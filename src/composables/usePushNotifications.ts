import { computed, ref } from 'vue';

import { ApiError, NotificationApi, type NotificationSettingsDTO } from '@/api';

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);
    for (let i = 0; i < rawData.length; i += 1) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

export function detectIosNeedsStandalone(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
        return false;
    }
    const ua = navigator.userAgent || '';
    const isIosDevice =
        /iPad|iPhone|iPod/i.test(ua) ||
        (/Macintosh/i.test(ua) &&
            typeof navigator.maxTouchPoints === 'number' &&
            navigator.maxTouchPoints > 1);
    if (!isIosDevice) {
        return false;
    }

    const nav = navigator as Navigator & { standalone?: boolean };
    const isStandalone =
        Boolean(nav.standalone) ||
        (typeof window.matchMedia === 'function' &&
            window.matchMedia('(display-mode: standalone)').matches);
    return !isStandalone;
}

export type CalendarPlatform = 'apple' | 'google' | 'other';

export function detectCalendarPlatform(
    userAgent?: string,
    maxTouchPoints?: number
): CalendarPlatform {
    const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
    const touchPoints =
        maxTouchPoints ??
        (typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number'
            ? navigator.maxTouchPoints
            : 0);

    if (/iPhone|iPad|iPod/i.test(ua)) {
        return 'apple';
    }
    if (/Macintosh|Mac OS X/i.test(ua) || (/Mac/i.test(ua) && touchPoints > 1)) {
        return 'apple';
    }
    if (/Android|CrOS/i.test(ua)) {
        return 'google';
    }
    return 'other';
}

export function buildGoogleCalendarSubscribeUrl(webcalUrl: string): string {
    return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`;
}

async function getOrRegisterServiceWorker(): Promise<ServiceWorkerRegistration> {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) {
        return existing;
    }
    const swUrl = `${import.meta.env.BASE_URL || '/'}sw.js`;
    return navigator.serviceWorker.register(swUrl);
}

export function usePushNotifications() {
    const settings = ref<NotificationSettingsDTO | null>(null);
    const isLoading = ref(false);
    const isBusy = ref(false);
    const errorMessage = ref<string | null>(null);
    const statusMessage = ref<string | null>(null);

    const isSupported = computed(() => {
        if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
        return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    });

    const iosNeedsStandalone = computed(() => detectIosNeedsStandalone());

    const browserPermission = computed<NotificationPermission | 'unsupported'>(() => {
        if (typeof window === 'undefined' || !('Notification' in window)) {
            return 'unsupported';
        }
        return Notification.permission;
    });

    const loadSettings = async (): Promise<void> => {
        isLoading.value = true;
        errorMessage.value = null;
        try {
            settings.value = await NotificationApi.getSettings();
        } catch (error) {
            errorMessage.value =
                error instanceof ApiError
                    ? error.message
                    : 'Не удалось загрузить настройки уведомлений';
        } finally {
            isLoading.value = false;
        }
    };

    const enablePush = async (): Promise<boolean> => {
        errorMessage.value = null;
        statusMessage.value = null;

        if (!isSupported.value) {
            errorMessage.value = iosNeedsStandalone.value
                ? 'На iPhone сначала добавьте Memento на экран «Домой» и откройте его оттуда.'
                : 'Этот браузер не поддерживает Web Push уведомления.';
            return false;
        }

        if (!settings.value) {
            await loadSettings();
        }
        if (!settings.value?.push_configured || !settings.value.vapid_public_key) {
            errorMessage.value = 'Push-уведомления временно недоступны на сервере.';
            return false;
        }

        isBusy.value = true;
        try {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                errorMessage.value =
                    'Разрешение на уведомления не выдано. Разрешите уведомления в настройках браузера.';
                return false;
            }

            const registration = await getOrRegisterServiceWorker();
            await navigator.serviceWorker.ready;

            let subscription = await registration.pushManager.getSubscription();
            if (!subscription) {
                subscription = await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(settings.value.vapid_public_key),
                });
            }

            const json = subscription.toJSON();
            if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
                throw new Error('Браузер вернул неполную push-подписку');
            }

            settings.value = await NotificationApi.subscribePush({
                endpoint: json.endpoint,
                keys: {
                    p256dh: json.keys.p256dh,
                    auth: json.keys.auth,
                },
                user_agent: navigator.userAgent,
            });
            statusMessage.value = 'Push-уведомления включены на этом устройстве';
            return true;
        } catch (error) {
            if (error instanceof ApiError) {
                errorMessage.value = error.message;
            } else if (error instanceof Error) {
                errorMessage.value = error.message;
            } else {
                errorMessage.value = 'Не удалось включить Push-уведомления';
            }
            return false;
        } finally {
            isBusy.value = false;
        }
    };

    const disablePush = async (): Promise<boolean> => {
        errorMessage.value = null;
        statusMessage.value = null;
        isBusy.value = true;
        try {
            if (isSupported.value) {
                const registration = await navigator.serviceWorker.getRegistration();
                const subscription = await registration?.pushManager.getSubscription();
                if (subscription) {
                    const endpoint = subscription.endpoint;
                    await subscription.unsubscribe();
                    settings.value = await NotificationApi.unsubscribePush(endpoint);
                    statusMessage.value = 'Push-уведомления отключены на этом устройстве';
                    return true;
                }
            }

            settings.value = await NotificationApi.updateSettings({ push_enabled: false });
            statusMessage.value = 'Push-уведомления отключены';
            return true;
        } catch (error) {
            errorMessage.value =
                error instanceof ApiError ? error.message : 'Не удалось отключить Push-уведомления';
            return false;
        } finally {
            isBusy.value = false;
        }
    };

    const sendTestPush = async (): Promise<boolean> => {
        errorMessage.value = null;
        statusMessage.value = null;
        isBusy.value = true;
        try {
            const res = await NotificationApi.sendTestPush();
            if (res.sent > 0) {
                statusMessage.value = `Тестовое уведомление отправлено (устройств: ${res.sent})`;
                return true;
            }
            errorMessage.value =
                'Не удалось доставить уведомление. Попробуйте переподключить устройство.';
            return false;
        } catch (error) {
            errorMessage.value =
                error instanceof ApiError
                    ? error.message
                    : 'Не удалось отправить тестовое уведомление';
            return false;
        } finally {
            isBusy.value = false;
        }
    };

    const rotateCalendarUrl = async (): Promise<boolean> => {
        errorMessage.value = null;
        statusMessage.value = null;
        isBusy.value = true;
        try {
            settings.value = await NotificationApi.rotateCalendarToken();
            statusMessage.value = 'Ссылка календаря обновлена. Старая ссылка больше не работает.';
            return true;
        } catch (error) {
            errorMessage.value =
                error instanceof ApiError ? error.message : 'Не удалось обновить ссылку календаря';
            return false;
        } finally {
            isBusy.value = false;
        }
    };

    return {
        settings,
        isLoading,
        isBusy,
        errorMessage,
        statusMessage,
        isSupported,
        iosNeedsStandalone,
        browserPermission,
        loadSettings,
        enablePush,
        disablePush,
        sendTestPush,
        rotateCalendarUrl,
    };
}
