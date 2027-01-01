import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPinia, setActivePinia } from 'pinia';

import NotificationSettingsModal from '@/shared/ui/components/NotificationSettingsModal.vue';

import { NotificationApi, type NotificationSettingsDTO } from '@/api';

import {
    buildGoogleCalendarSubscribeUrl,
    detectCalendarPlatform,
    detectIosNeedsStandalone,
    urlBase64ToUint8Array,
    usePushNotifications,
} from './usePushNotifications';

const mockSettings: NotificationSettingsDTO = {
    push_enabled: false,
    push_configured: true,
    vapid_public_key:
        'BN0Ktx-j5wz8VVQgO4B4EPaAWW6ePXeyHOKD7ncEP9ZpXjvdqFteWg8hh1MRu951WznAxXn0hFpBU3vLhArZvO8',
    subscriptions_count: 0,
    calendar_url: 'https://memento.example.com/api/calendar/token123.ics',
    webcal_url: 'webcal://memento.example.com/api/calendar/token123.ics',
};

describe('usePushNotifications helpers', () => {
    it('decodes base64url VAPID public key to Uint8Array', () => {
        const bytes = urlBase64ToUint8Array('SGVsbG8');
        expect(Array.from(bytes)).toEqual([72, 101, 108, 108, 111]);
    });

    it('builds Google Calendar subscription link from webcal URL', () => {
        const url = buildGoogleCalendarSubscribeUrl(
            'webcal://memento.example.com/api/calendar/abc.ics'
        );
        expect(url).toBe(
            'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fmemento.example.com%2Fapi%2Fcalendar%2Fabc.ics'
        );
    });

    it('detects iOS Safari needing standalone install', () => {
        const originalUA = navigator.userAgent;
        Object.defineProperty(navigator, 'userAgent', {
            value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
            configurable: true,
        });
        expect(detectIosNeedsStandalone()).toBe(true);

        Object.defineProperty(navigator, 'userAgent', {
            value: originalUA,
            configurable: true,
        });
    });

    it('detects calendar platform accurately across OSes', () => {
        expect(
            detectCalendarPlatform(
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0'
            )
        ).toBe('other');
        expect(
            detectCalendarPlatform(
                'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0'
            )
        ).toBe('other');
        expect(
            detectCalendarPlatform(
                'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'
            )
        ).toBe('apple');
        expect(
            detectCalendarPlatform(
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15'
            )
        ).toBe('apple');
        expect(
            detectCalendarPlatform(
                'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0'
            )
        ).toBe('google');
        expect(detectCalendarPlatform('')).toBe('other');
    });
});

describe('usePushNotifications composable & modal', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        vi.restoreAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('loads settings and rotates calendar link', async () => {
        vi.spyOn(NotificationApi, 'getSettings').mockResolvedValue(mockSettings);
        vi.spyOn(NotificationApi, 'rotateCalendarToken').mockResolvedValue({
            ...mockSettings,
            calendar_url: 'https://memento.example.com/api/calendar/newtoken.ics',
            webcal_url: 'webcal://memento.example.com/api/calendar/newtoken.ics',
        });

        const composable = usePushNotifications();
        await composable.loadSettings();
        expect(composable.settings.value?.calendar_url).toBe(mockSettings.calendar_url);

        const rotated = await composable.rotateCalendarUrl();
        expect(rotated).toBe(true);
        expect(composable.settings.value?.calendar_url).toContain('newtoken.ics');
    });

    it('renders NotificationSettingsModal with compact copy, Apple/iOS and Google Calendar links, and error retry state', async () => {
        const getSettingsSpy = vi
            .spyOn(NotificationApi, 'getSettings')
            .mockRejectedValueOnce(new Error('Network down'))
            .mockResolvedValueOnce(mockSettings);

        const wrapper = mount(NotificationSettingsModal, {
            global: {
                stubs: {
                    Teleport: true,
                },
            },
        });

        await (wrapper.vm as unknown as { open: () => Promise<void> }).open();
        await wrapper.vm.$nextTick();

        expect(wrapper.text()).toContain('Не удалось загрузить настройки');
        expect(wrapper.text()).toContain('Повторить');

        await wrapper.find('.notif-state .primary-btn').trigger('click');
        await wrapper.vm.$nextTick();
        await new Promise((resolve) => setTimeout(resolve, 0));
        await wrapper.vm.$nextTick();

        expect(getSettingsSpy).toHaveBeenCalledTimes(2);
        expect(wrapper.text()).toContain('Уведомления');
        expect(wrapper.text()).toContain('Push-уведомления');
        expect(wrapper.text()).not.toContain('VAPID');
        expect(wrapper.text()).not.toContain('.ics');
        expect(wrapper.text()).toContain('Apple / iOS');
        expect(wrapper.text()).toContain('Google');

        const appleLink = wrapper.find('a[href^="webcal://"]');
        expect(appleLink.exists()).toBe(true);
        expect(appleLink.attributes('href')).toBe(mockSettings.webcal_url);

        const googleLink = wrapper.find('a[href^="https://calendar.google.com/"]');
        expect(googleLink.exists()).toBe(true);
    });

    it('does not highlight Apple/iOS on Windows and highlights matching platform on iOS/Android', async () => {
        vi.spyOn(NotificationApi, 'getSettings').mockResolvedValue(mockSettings);
        const originalUA = navigator.userAgent;

        try {
            Object.defineProperty(navigator, 'userAgent', {
                value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0',
                configurable: true,
            });
            const winWrapper = mount(NotificationSettingsModal, {
                global: { stubs: { Teleport: true } },
            });
            await (winWrapper.vm as unknown as { open: () => Promise<void> }).open();
            await winWrapper.vm.$nextTick();

            expect(winWrapper.find('a[href^="webcal://"]').classes()).toContain('secondary-btn');
            expect(winWrapper.find('a[href^="webcal://"]').classes()).not.toContain('primary-btn');
            expect(winWrapper.find('a[href^="https://calendar.google.com/"]').classes()).toContain(
                'secondary-btn'
            );

            Object.defineProperty(navigator, 'userAgent', {
                value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
                configurable: true,
            });
            const iosWrapper = mount(NotificationSettingsModal, {
                global: { stubs: { Teleport: true } },
            });
            await (iosWrapper.vm as unknown as { open: () => Promise<void> }).open();
            await iosWrapper.vm.$nextTick();

            expect(iosWrapper.find('a[href^="webcal://"]').classes()).toContain('primary-btn');
            expect(iosWrapper.find('a[href^="https://calendar.google.com/"]').classes()).toContain(
                'secondary-btn'
            );

            Object.defineProperty(navigator, 'userAgent', {
                value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0.0.0',
                configurable: true,
            });
            const androidWrapper = mount(NotificationSettingsModal, {
                global: { stubs: { Teleport: true } },
            });
            await (androidWrapper.vm as unknown as { open: () => Promise<void> }).open();
            await androidWrapper.vm.$nextTick();

            expect(androidWrapper.find('a[href^="webcal://"]').classes()).toContain(
                'secondary-btn'
            );
            expect(
                androidWrapper.find('a[href^="https://calendar.google.com/"]').classes()
            ).toContain('primary-btn');
        } finally {
            Object.defineProperty(navigator, 'userAgent', {
                value: originalUA,
                configurable: true,
            });
        }
    });
});
