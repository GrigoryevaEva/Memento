<script setup lang="ts">
    import { computed, onBeforeUnmount, ref } from 'vue';

    import {
        buildGoogleCalendarSubscribeUrl,
        detectCalendarPlatform,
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
    const calendarPlatform = computed(() => detectCalendarPlatform());

    const pushBlockedReason = computed<string | null>(() => {
        if (!settings.value || settings.value.push_enabled) return null;
        if (iosNeedsStandalone.value) {
            return 'На iPhone/iPad: «Поделиться → На экран Домой», затем откройте Memento с домашнего экрана.';
        }
        if (!isSupported.value) {
            return 'Этот браузер не поддерживает push-уведомления.';
        }
        if (browserPermission.value === 'denied') {
            return 'Разрешите уведомления для сайта в настройках браузера.';
        }
        if (!settings.value.push_configured) {
            return 'Push-уведомления пока не подключены на сервере.';
        }
        return null;
    });

    const isPushToggleDisabled = computed(() => {
        if (isBusy.value || !settings.value) return true;
        if (settings.value.push_enabled) return false;
        return Boolean(pushBlockedReason.value);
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
                    <h2
                        id="notifModalTitle"
                        class="notif-title"
                    >
                        Уведомления
                    </h2>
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
                    v-if="isLoading && !settings"
                    class="notif-state"
                    role="status"
                >
                    <div
                        class="notif-spinner"
                        aria-hidden="true"
                    />
                    <p class="notif-state-text">Загружаем настройки…</p>
                </div>

                <div
                    v-else-if="!settings"
                    class="notif-state"
                    role="alert"
                >
                    <p class="notif-state-title">Не удалось загрузить настройки</p>
                    <p class="notif-state-text">
                        {{ errorMessage || 'Проверьте интернет-соединение и попробуйте снова.' }}
                    </p>
                    <button
                        type="button"
                        class="primary-btn"
                        :disabled="isLoading"
                        @click="loadSettings"
                    >
                        Повторить
                    </button>
                </div>

                <div
                    v-else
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
                                <h3 class="card-title">Push-уведомления</h3>
                                <p class="card-desc">
                                    Напоминания на устройство, когда пора повторить карточки.
                                </p>
                            </div>
                            <span
                                class="status-pill"
                                :class="{ active: settings.push_enabled }"
                            >
                                {{ settings.push_enabled ? 'ВКЛ' : 'ВЫКЛ' }}
                            </span>
                        </div>

                        <p
                            v-if="pushBlockedReason"
                            class="blocked-hint"
                        >
                            {{ pushBlockedReason }}
                        </p>

                        <div class="card-actions">
                            <button
                                type="button"
                                class="primary-btn"
                                :disabled="isPushToggleDisabled"
                                @click="handleTogglePush"
                            >
                                {{ settings.push_enabled ? 'Отключить' : 'Включить уведомления' }}
                            </button>

                            <button
                                v-if="settings.push_enabled && settings.subscriptions_count > 0"
                                type="button"
                                class="secondary-btn"
                                :disabled="isBusy"
                                @click="sendTestPush"
                            >
                                Тест
                            </button>
                        </div>
                    </section>

                    <section class="notif-card">
                        <div class="card-head">
                            <div>
                                <h3 class="card-title">Календарь</h3>
                                <p class="card-desc">
                                    Добавит расписание повторений с напоминаниями в ваш календарь.
                                </p>
                            </div>
                        </div>

                        <div class="calendar-actions-grid">
                            <a
                                class="link-btn"
                                :class="
                                    calendarPlatform === 'apple' ? 'primary-btn' : 'secondary-btn'
                                "
                                :href="settings.webcal_url"
                            >
                                Apple / iOS
                            </a>
                            <a
                                class="link-btn"
                                :class="
                                    calendarPlatform === 'google' ? 'primary-btn' : 'secondary-btn'
                                "
                                :href="googleCalendarUrl"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Google
                            </a>
                            <button
                                type="button"
                                class="secondary-btn"
                                @click="handleCopyCalendarUrl"
                            >
                                {{ copied ? 'Скопировано' : 'Копировать ссылку' }}
                            </button>
                            <button
                                type="button"
                                class="ghost-btn"
                                :disabled="isBusy"
                                @click="rotateCalendarUrl"
                            >
                                Сбросить ссылку
                            </button>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    </Teleport>
</template>

<style scoped lang="scss">
    .notif-backdrop {
        position: fixed;
        z-index: 600;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 14px;
        background: rgb(14 15 18 / 56%);
        backdrop-filter: blur(6px);
    }

    .notif-modal {
        width: min(480px, 100%);
        max-height: calc(100dvh - 28px);
        padding: 16px;
        color: var(--ink);
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 18px;
        box-shadow: 6px 6px 0 var(--shadow);
        overflow-y: auto;
    }

    .notif-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        margin-bottom: 12px;
    }

    .notif-title {
        margin: 0;
        font-family: var(--display);
        font-size: 1.1rem;
        font-weight: 900;
        line-height: 1.15;
        text-transform: uppercase;
    }

    .close-btn {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 32px;
        height: 32px;
        color: var(--ink);
        font-size: 0.95rem;
        font-weight: 700;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 50%;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                color: var(--on-accent-2);
                background: var(--accent-2);
            }
        }
    }

    .notif-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 20px 8px 12px;
        text-align: center;
    }

    .notif-state-title {
        margin: 0;
        font-family: var(--display);
        font-size: 0.94rem;
        font-weight: 700;
    }

    .notif-state-text {
        margin: 0;
        max-width: 340px;
        color: var(--muted);
        font-size: 0.82rem;
        line-height: 1.45;
    }

    .notif-spinner {
        width: 26px;
        height: 26px;
        border: 3px solid var(--surface-soft);
        border-top-color: var(--accent-2);
        border-radius: 50%;
        animation: notif-spin 0.8s linear infinite;
    }

    @keyframes notif-spin {
        to {
            transform: rotate(360deg);
        }
    }

    .notif-body {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .notif-alert {
        margin: 0;
        padding: 8px 10px;
        font-size: 0.78rem;
        font-weight: 600;
        border: 2px solid var(--border);
        border-radius: 10px;

        &.is-error {
            color: #7f1d1d;
            background: #fee2e2;
        }

        &.is-success {
            color: #14532d;
            background: #dcfce7;
        }
    }

    .notif-card {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 12px;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 14px;
    }

    .card-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
    }

    .card-title {
        margin: 0 0 2px;
        font-family: var(--ui);
        font-size: 0.9rem;
        font-weight: 700;
    }

    .card-desc {
        margin: 0;
        color: var(--muted);
        font-size: 0.78rem;
        line-height: 1.38;
    }

    .status-pill {
        flex-shrink: 0;
        padding: 2px 8px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.66rem;
        font-weight: 700;
        background: var(--surface);
        border: 1.5px solid var(--border);
        border-radius: 999px;

        &.active {
            color: var(--on-accent-3);
            background: var(--accent-3);
        }
    }

    .blocked-hint {
        margin: 0;
        padding: 7px 10px;
        color: var(--ink);
        font-size: 0.76rem;
        line-height: 1.38;
        background: var(--surface);
        border: 1.5px dashed var(--border);
        border-radius: 9px;
    }

    .card-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .calendar-actions-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
    }

    .primary-btn,
    .secondary-btn,
    .ghost-btn {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        padding: 8px 11px;
        font-family: var(--ui);
        font-size: 0.78rem;
        font-weight: 700;
        text-align: center;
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
</style>
