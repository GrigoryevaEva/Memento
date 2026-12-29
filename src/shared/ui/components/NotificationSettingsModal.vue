<script setup lang="ts">
    import { computed, onBeforeUnmount, ref } from 'vue';

    import {
        buildGoogleCalendarSubscribeUrl,
        usePushNotifications,
    } from '@/composables/usePushNotifications';

    import { useNotificationStore } from '@/stores';

    const isOpen = ref(false);
    const copied = ref(false);
    let copyTimer: ReturnType<typeof setTimeout> | null = null;

    const notifications = useNotificationStore();
    const {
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
    } = usePushNotifications();

    const googleCalendarUrl = computed(() =>
        settings.value ? buildGoogleCalendarSubscribeUrl(settings.value.webcal_url) : '#'
    );

    const isPushToggleDisabled = computed(() => {
        if (isBusy.value || !settings.value) return true;
        if (settings.value.push_enabled) return false;
        return !settings.value.push_configured || !isSupported.value || iosNeedsStandalone.value;
    });

    const handleKeydown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && isOpen.value) {
            close();
        }
    };

    const open = async () => {
        isOpen.value = true;
        window.addEventListener('keydown', handleKeydown);
        await loadSettings();
    };

    const close = () => {
        isOpen.value = false;
        window.removeEventListener('keydown', handleKeydown);
    };

    const handleTogglePush = async () => {
        if (settings.value?.push_enabled) {
            await disablePush();
        } else {
            await enablePush();
        }
    };

    const handleCopyCalendarUrl = async () => {
        if (!settings.value?.calendar_url) return;
        try {
            await navigator.clipboard.writeText(settings.value.calendar_url);
            copied.value = true;
            if (copyTimer) clearTimeout(copyTimer);
            copyTimer = setTimeout(() => {
                copied.value = false;
            }, 2200);
            notifications.notifySuccess('Ссылка на календарь скопирована');
        } catch {
            notifications.notifyError('Не удалось скопировать ссылку');
        }
    };

    onBeforeUnmount(() => {
        window.removeEventListener('keydown', handleKeydown);
        if (copyTimer) clearTimeout(copyTimer);
    });

    defineExpose({
        open,
        close,
    });
</script>

<template>
    <Teleport to="body">
        <div
            v-if="isOpen"
            class="notif-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notifModalTitle"
            @click.self="close"
        >
            <div class="notif-modal">
                <header class="notif-header">
                    <div>
                        <p class="notif-eyebrow">НАПОМИНАНИЯ</p>
                        <h2
                            id="notifModalTitle"
                            class="notif-title"
                        >
                            Уведомления о повторениях
                        </h2>
                    </div>
                    <button
                        type="button"
                        class="close-btn"
                        aria-label="Закрыть настройки уведомлений"
                        @click="close"
                    >
                        ✕
                    </button>
                </header>

                <div
                    v-if="isLoading"
                    class="notif-loading"
                >
                    Загружаем настройки…
                </div>

                <div
                    v-else-if="settings"
                    class="notif-body"
                >
                    <p
                        v-if="errorMessage"
                        class="notif-alert is-error"
                        role="alert"
                    >
                        {{ errorMessage }}
                    </p>
                    <p
                        v-else-if="statusMessage"
                        class="notif-alert is-success"
                        role="status"
                    >
                        {{ statusMessage }}
                    </p>

                    <section class="notif-card">
                        <div class="card-head">
                            <div>
                                <h3 class="card-title">Push-уведомления (PWA)</h3>
                                <p class="card-desc">
                                    Мгновенные сгруппированные уведомления, когда карточки готовы к
                                    повторению.
                                </p>
                            </div>
                            <span
                                class="status-pill"
                                :class="{ active: settings.push_enabled }"
                            >
                                {{ settings.push_enabled ? 'ВКЛ' : 'ВЫКЛ' }}
                            </span>
                        </div>

                        <div
                            v-if="iosNeedsStandalone"
                            class="ios-hint"
                        >
                            <strong>Для iPhone / iPad:</strong> нажмите в Safari
                            <em>«Поделиться → На экран Домой»</em> и откройте Memento с домашнего
                            экрана, чтобы включить системные Push-уведомления.
                        </div>

                        <div
                            v-else-if="!isSupported"
                            class="ios-hint"
                        >
                            Текущий браузер не поддерживает Web Push. Вы можете использовать
                            подписку на календарь ниже.
                        </div>

                        <div
                            v-else-if="browserPermission === 'denied'"
                            class="ios-hint"
                        >
                            Уведомления для этого сайта заблокированы в настройках браузера.
                        </div>

                        <div
                            v-if="!settings.push_configured"
                            class="ios-hint"
                        >
                            На сервере ещё не заданы VAPID-ключи (<code>VAPID_PUBLIC_KEY</code> /
                            <code>VAPID_PRIVATE_KEY</code>). После настройки на HTTPS-сервере
                            переключатель заработает автоматически.
                        </div>

                        <div class="card-actions">
                            <button
                                type="button"
                                class="primary-btn"
                                :disabled="isPushToggleDisabled"
                                @click="handleTogglePush"
                            >
                                {{
                                    settings.push_enabled
                                        ? 'Отключить на этом устройстве'
                                        : 'Включить Push-уведомления'
                                }}
                            </button>

                            <button
                                v-if="settings.push_enabled && settings.subscriptions_count > 0"
                                type="button"
                                class="secondary-btn"
                                :disabled="isBusy"
                                @click="sendTestPush"
                            >
                                Тестовый пуш
                            </button>
                        </div>

                        <p class="meta-line">
                            Подключённых устройств:
                            <strong>{{ settings.subscriptions_count }}</strong>
                        </p>
                    </section>

                    <section class="notif-card">
                        <div class="card-head">
                            <div>
                                <h3 class="card-title">Календарь (iOS / Apple и Google)</h3>
                                <p class="card-desc">
                                    Приватная <code>.ics</code>-подписка: карточки группируются по
                                    часовым слотам с напоминанием.
                                </p>
                            </div>
                        </div>

                        <div class="url-row">
                            <input
                                type="text"
                                class="url-input"
                                :value="settings.calendar_url"
                                readonly
                                aria-label="Ссылка на iCal календарь"
                            />
                            <button
                                type="button"
                                class="secondary-btn"
                                @click="handleCopyCalendarUrl"
                            >
                                {{ copied ? 'Скопировано' : 'Копировать' }}
                            </button>
                        </div>

                        <div class="card-actions">
                            <a
                                class="primary-btn link-btn"
                                :href="settings.webcal_url"
                            >
                                Apple / iOS Календарь
                            </a>
                            <a
                                class="secondary-btn link-btn"
                                :href="googleCalendarUrl"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Google Календарь
                            </a>
                            <button
                                type="button"
                                class="ghost-btn"
                                :disabled="isBusy"
                                @click="rotateCalendarUrl"
                            >
                                Сбросить ссылку
                            </button>
                        </div>

                        <p class="meta-line">
                            В Google Календаре также можно добавить вручную:
                            <em>Другие календари (+) → Добавить по URL</em>.
                        </p>
                    </section>
                </div>
            </div>
        </div>
    </Teleport>
</template>

<style scoped lang="scss">
    .notif-backdrop {
        position: fixed;
        inset: 0;
        z-index: 300;
        display: grid;
        place-items: center;
        padding: 16px;
        background: rgba(14, 15, 18, 0.56);
        backdrop-filter: blur(6px);
    }

    .notif-modal {
        width: min(560px, 100%);
        max-height: 90dvh;
        overflow-y: auto;
        padding: 20px;
        color: var(--ink);
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 20px;
        box-shadow: 8px 8px 0 var(--shadow);
    }

    .notif-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 16px;
    }

    .notif-eyebrow {
        margin: 0 0 4px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.08em;
    }

    .notif-title {
        margin: 0;
        font-family: var(--display);
        font-size: 1.25rem;
        font-weight: 900;
        line-height: 1.15;
    }

    .close-btn {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 34px;
        height: 34px;
        color: var(--ink);
        font-size: 1rem;
        font-weight: 700;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 50%;
        cursor: pointer;

        &:hover {
            color: var(--on-accent-2);
            background: var(--accent-2);
        }
    }

    .notif-loading {
        padding: 24px 0;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.82rem;
        text-align: center;
    }

    .notif-body {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .notif-alert {
        margin: 0;
        padding: 10px 12px;
        font-size: 0.82rem;
        font-weight: 600;
        border: 2px solid var(--border);
        border-radius: 12px;

        &.is-error {
            background: #fee2e2;
            color: #7f1d1d;
        }

        &.is-success {
            background: #dcfce7;
            color: #14532d;
        }
    }

    .notif-card {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 14px;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 16px;
    }

    .card-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
    }

    .card-title {
        margin: 0 0 4px;
        font-family: var(--ui);
        font-size: 0.96rem;
        font-weight: 700;
    }

    .card-desc {
        margin: 0;
        color: var(--muted);
        font-size: 0.82rem;
        line-height: 1.4;
    }

    .status-pill {
        flex-shrink: 0;
        padding: 3px 9px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        background: var(--surface);
        border: 1.5px solid var(--border);
        border-radius: 999px;

        &.active {
            color: var(--on-accent-3);
            background: var(--accent-3);
        }
    }

    .ios-hint {
        padding: 10px 12px;
        font-size: 0.8rem;
        line-height: 1.45;
        background: var(--surface);
        border: 1.5px dashed var(--border);
        border-radius: 10px;
    }

    .url-row {
        display: flex;
        gap: 8px;
    }

    .url-input {
        flex: 1;
        min-width: 0;
        padding: 8px 10px;
        color: var(--ink);
        font-family: var(--mono);
        font-size: 0.74rem;
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 10px;
    }

    .card-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .primary-btn,
    .secondary-btn,
    .ghost-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 8px 14px;
        font-family: var(--ui);
        font-size: 0.8rem;
        font-weight: 700;
        text-decoration: none;
        border: 2px solid var(--border);
        border-radius: 10px;
        cursor: pointer;

        &:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    }

    .primary-btn {
        color: var(--on-accent-3);
        background: var(--accent-3);
        box-shadow: 2px 2px 0 var(--shadow);
    }

    .secondary-btn {
        color: var(--ink);
        background: var(--surface);
        box-shadow: 2px 2px 0 var(--shadow);
    }

    .ghost-btn {
        color: var(--muted);
        background: transparent;
        border-style: dashed;
    }

    .meta-line {
        margin: 0;
        color: var(--muted);
        font-size: 0.75rem;
        line-height: 1.4;
    }

    @media (max-width: 520px) {
        .url-row {
            flex-direction: column;
        }
    }
</style>
