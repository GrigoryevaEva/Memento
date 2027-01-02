<script setup lang="ts">
    import { computed, inject } from 'vue';

    import NotificationSettingsContent from '@/shared/ui/components/NotificationSettingsContent.vue';

    import { useAppUpdate, useTheme } from '@/composables';
    import { useAuthStore, useCardStore, useNotificationStore, useSectionStore } from '@/stores';

    const AUTHOR_GITHUB_URL = 'https://github.com/GrigoryevaEva';
    const REPO_GITHUB_URL = 'https://github.com/GrigoryevaEva/Memento';

    const authStore = useAuthStore();
    const sectionStore = useSectionStore();
    const cardStore = useCardStore();
    const notifications = useNotificationStore();
    const { isDark, toggleTheme } = useTheme();
    const {
        currentVersion,
        remoteVersion,
        hasUpdate,
        isChecking,
        isUpdating,
        checkForUpdate,
        applyUpdateAndResetCache,
        openReleaseNotes,
    } = useAppUpdate();

    const requestLogout = inject<(() => void) | null>('requestLogout', null);

    const userEmail = computed(() => authStore.email || 'Пользователь');
    const userInitial = computed(() => (userEmail.value[0] || 'M').toUpperCase());
    const sectionsCount = computed(() => sectionStore.sections.length);
    const cardsCount = computed(() => cardStore.cards.length);
    const dueCount = computed(() => cardStore.dueCards.length);

    const handleToggleTheme = (e: MouseEvent) => {
        toggleTheme(e, (next) => {
            if (authStore.isAuthenticated) {
                void authStore.updateTheme(next);
            }
        });
    };

    const handleCheckUpdates = async () => {
        const result = await checkForUpdate({ force: true });
        if (result.error) {
            notifications.notifyError(result.error);
        } else if (result.hasUpdate && result.version) {
            notifications.notifyInfo(`Доступна новая версия v${result.version}`);
        } else {
            notifications.notifySuccess(`Установлена последняя версия v${currentVersion}`);
        }
    };

    const handleApplyUpdate = async () => {
        await applyUpdateAndResetCache();
    };

    const handleLogoutClick = () => {
        requestLogout?.();
    };
</script>

<template>
    <div class="profile-page">
        <section
            v-if="hasUpdate && remoteVersion"
            class="update-banner"
            role="status"
        >
            <div class="update-banner-content">
                <div class="update-banner-meta">
                    <span class="update-pill">
                        <span
                            class="update-pill-dot"
                            aria-hidden="true"
                        />
                        НОВАЯ ВЕРСИЯ
                    </span>
                    <span class="update-version-diff">
                        v{{ currentVersion }} → v{{ remoteVersion }}
                    </span>
                </div>
                <h2 class="update-banner-title">Вышло обновление Memento</h2>
                <p class="update-banner-desc">
                    Загрузите свежую сборку и обновите кэш. Ваши данные и вход сохранятся.
                </p>
            </div>
            <button
                type="button"
                class="update-banner-btn"
                :disabled="isUpdating"
                @click="handleApplyUpdate"
            >
                {{ isUpdating ? 'Обновляем…' : `Обновить до v${remoteVersion} →` }}
            </button>
        </section>

        <section class="profile-hero">
            <div
                class="hero-stripe"
                aria-hidden="true"
            />
            <div class="hero-inner">
                <div class="hero-top-row">
                    <span class="hero-tag">ПРОФИЛЬ · MEMENTO</span>
                    <span class="hero-version">v{{ currentVersion }}</span>
                </div>

                <div class="hero-identity">
                    <div class="hero-user-row">
                        <div
                            class="hero-avatar"
                            aria-hidden="true"
                        >
                            {{ userInitial }}
                        </div>
                        <h1 class="hero-email">{{ userEmail }}</h1>
                    </div>

                    <div class="hero-stats">
                        <span class="stat-chip stat-yellow">
                            <span class="stat-label">Разделов:</span>
                            <span class="stat-val">{{ sectionsCount }}</span>
                        </span>
                        <span class="stat-chip stat-lime">
                            <span class="stat-label">Карточек:</span>
                            <span class="stat-val">{{ cardsCount }}</span>
                        </span>
                        <span class="stat-chip stat-red">
                            <span class="stat-label">К повтору:</span>
                            <span class="stat-val">{{ dueCount }}</span>
                        </span>
                    </div>
                </div>

                <div class="hero-app-actions">
                    <div class="hero-update-buttons">
                        <button
                            type="button"
                            class="hero-action-btn is-accent is-primary-mobile"
                            :disabled="isChecking || isUpdating"
                            @click="handleCheckUpdates"
                        >
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2.4"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <polyline points="23 4 23 10 17 10" />
                                <polyline points="1 20 1 14 7 14" />
                                <path
                                    d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"
                                />
                            </svg>
                            <span>{{ isChecking ? 'Проверяем…' : 'Проверить обновления' }}</span>
                        </button>

                        <button
                            type="button"
                            class="hero-action-btn"
                            :disabled="isUpdating"
                            @click="handleApplyUpdate"
                        >
                            <span>{{ isUpdating ? 'Сбрасываем…' : 'Сбросить кэш' }}</span>
                        </button>

                        <button
                            type="button"
                            class="hero-action-btn"
                            @click="openReleaseNotes"
                        >
                            <span>Что нового</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        class="hero-logout-btn"
                        @click="handleLogoutClick"
                    >
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.4"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <polyline points="16 17 21 12 16 7" />
                            <line
                                x1="21"
                                y1="12"
                                x2="9"
                                y2="12"
                            />
                        </svg>
                        <span>Выйти из аккаунта</span>
                    </button>
                </div>
            </div>
        </section>

        <div class="section-heading-row">
            <h2 class="section-heading">Настройки</h2>
        </div>

        <div class="profile-grid">
            <article class="spine-card card-notifications">
                <div
                    class="spine-rail spine-green"
                    aria-hidden="true"
                >
                    <span class="spine-num">01</span>
                    <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                </div>
                <div class="spine-body">
                    <h3 class="spine-title">Уведомления и календарь</h3>
                    <NotificationSettingsContent auto-load />
                </div>
            </article>

            <div class="profile-side-col">
                <article class="spine-card">
                    <div
                        class="spine-rail spine-yellow"
                        aria-hidden="true"
                    >
                        <span class="spine-num">02</span>
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.3"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path
                                v-if="isDark"
                                d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
                            />
                            <template v-else>
                                <circle
                                    cx="12"
                                    cy="12"
                                    r="4"
                                />
                                <path
                                    d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
                                />
                            </template>
                        </svg>
                    </div>
                    <div class="spine-body">
                        <h3 class="spine-title">Тема оформления</h3>
                        <p class="spine-desc">
                            Светлая или тёмная тема. Выбор синхронизируется с вашим аккаунтом.
                        </p>
                        <div class="theme-control-row">
                            <span class="theme-current-label">
                                {{ isDark ? 'Тёмная тема' : 'Светлая тема' }}
                            </span>
                            <button
                                type="button"
                                class="profile-theme-btn"
                                aria-label="Переключить тему оформления"
                                @click="handleToggleTheme"
                            >
                                <span
                                    class="profile-theme-thumb"
                                    :class="{ dark: isDark }"
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2.4"
                                        stroke-linecap="round"
                                        aria-hidden="true"
                                    >
                                        <path
                                            v-if="isDark"
                                            d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
                                        />
                                        <template v-else>
                                            <circle
                                                cx="12"
                                                cy="12"
                                                r="4"
                                            />
                                            <path
                                                d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
                                            />
                                        </template>
                                    </svg>
                                </span>
                            </button>
                        </div>
                    </div>
                </article>

                <article class="spine-card card-about">
                    <div
                        class="spine-rail spine-purple"
                        aria-hidden="true"
                    >
                        <span class="spine-num">03</span>
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.3"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path
                                d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"
                            />
                        </svg>
                    </div>
                    <div class="spine-body">
                        <h3 class="spine-title">О проекте</h3>
                        <p class="spine-desc">
                            Memento — интервальное повторение карточек по кривой забывания
                            Эббингауза.
                        </p>
                        <div class="project-links">
                            <a
                                class="project-link-btn"
                                :href="AUTHOR_GITHUB_URL"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <span>Автор на GitHub</span>
                                <span aria-hidden="true">↗</span>
                            </a>
                            <a
                                class="project-link-btn"
                                :href="REPO_GITHUB_URL"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <span>Репозиторий</span>
                                <span aria-hidden="true">↗</span>
                            </a>
                        </div>
                    </div>
                </article>
            </div>
        </div>

        <div class="logout-footer">
            <button
                type="button"
                class="profile-logout-btn"
                @click="handleLogoutClick"
            >
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line
                        x1="21"
                        y1="12"
                        x2="9"
                        y2="12"
                    />
                </svg>
                <span>Выйти из аккаунта</span>
            </button>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .profile-page {
        display: flex;
        flex-direction: column;
        gap: 20px;
        width: 100%;
        padding-bottom: 16px;
    }

    /* Update Banner (visible only when a newer version is detected) */
    .update-banner {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 14px;
        padding: 16px 18px;
        color: var(--on-accent-2);
        background: var(--accent-2);
        border: 2.5px solid var(--border);
        border-radius: 16px;
        box-shadow: 5px 5px 0 var(--shadow);
    }

    .update-banner-content {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
    }

    .update-banner-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .update-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 9px;
        color: var(--on-accent-3);
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        background: var(--accent-3);
        border: 2px solid #111214;
        border-radius: 7px;
    }

    .update-pill-dot {
        width: 7px;
        height: 7px;
        background: var(--accent-2);
        border-radius: 50%;
    }

    .update-version-diff {
        font-family: var(--mono);
        font-size: 0.78rem;
        font-weight: 700;
    }

    .update-banner-title {
        margin: 0;
        font-family: var(--display);
        font-size: 1.05rem;
        font-weight: 900;
        line-height: 1.18;
        text-transform: uppercase;
    }

    .update-banner-desc {
        margin: 0;
        font-size: 0.84rem;
        line-height: 1.4;
        opacity: 0.94;
    }

    .update-banner-btn {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        flex-shrink: 0;
        padding: 11px 18px;
        color: var(--on-accent-3);
        font-family: var(--ui);
        font-size: 0.84rem;
        font-weight: 700;
        text-transform: uppercase;
        background: var(--accent-3);
        border: 2px solid #111214;
        border-radius: 10px;
        box-shadow: 3px 3px 0 #111214;
        transition:
            transform 0.14s ease,
            box-shadow 0.14s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                box-shadow: 4px 4px 0 #111214;
                transform: translate(-1px, -1px);
            }
        }

        &:disabled {
            opacity: 0.65;
            cursor: not-allowed;
        }
    }

    /* Dark Editorial Hero */
    .profile-hero {
        color: var(--on-accent-1);
        background: var(--accent-1);
        border: 2.5px solid var(--border);
        border-radius: 18px;
        box-shadow: 6px 6px 0 var(--hero-shadow);
        overflow: hidden;
    }

    .hero-stripe {
        height: 6px;
        background: repeating-linear-gradient(90deg, var(--accent-2) 0 18px, transparent 18px 26px);
    }

    .hero-inner {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 18px 20px 20px;
    }

    .hero-top-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
    }

    .hero-tag {
        display: inline-flex;
        align-items: center;
        padding: 3px 10px;
        color: var(--on-accent-2);
        font-family: var(--mono);
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        background: var(--accent-2);
        border: 2px solid #111214;
        border-radius: 7px;
    }

    .hero-version {
        padding: 3px 10px;
        color: var(--on-accent-1);
        font-family: var(--mono);
        font-size: 0.76rem;
        font-weight: 700;
        background: rgb(255 255 255 / 10%);
        border: 1.5px solid rgb(255 255 255 / 22%);
        border-radius: 999px;
    }

    .hero-identity {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .hero-user-row {
        display: flex;
        align-items: center;
        gap: 14px;
        min-width: 0;
    }

    .hero-avatar {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 52px;
        height: 52px;
        color: var(--on-accent-3);
        font-family: var(--display);
        font-size: 1.35rem;
        font-weight: 900;
        background: var(--accent-3);
        border: 2px solid #111214;
        border-radius: 14px;
    }

    .hero-email {
        min-width: 0;
        margin: 0;
        font-family: var(--display);
        font-size: clamp(1rem, 2.2vw, 1.35rem);
        font-weight: 900;
        line-height: 1.2;
        overflow-wrap: anywhere;
    }

    .hero-stats {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .stat-chip {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: 5px;
        padding: 4px 11px;
        font-family: var(--mono);
        font-size: 0.74rem;
        font-weight: 700;
        border: 2px solid #111214;
        border-radius: 8px;
        white-space: nowrap;

        &.stat-yellow {
            color: var(--sp-yellow-ink);
            background: var(--sp-yellow);
        }

        &.stat-lime {
            color: var(--on-accent-3);
            background: var(--accent-3);
        }

        &.stat-red {
            color: var(--on-accent-2);
            background: var(--accent-2);
        }
    }

    .hero-app-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding-top: 12px;
        border-top: 1.5px dashed rgb(255 255 255 / 18%);
    }

    .hero-update-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .hero-action-btn {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: 6px;
        padding: 8px 13px;
        color: var(--on-accent-1);
        font-family: var(--ui);
        font-size: 0.78rem;
        font-weight: 700;
        background: rgb(255 255 255 / 10%);
        border: 1.5px solid rgb(255 255 255 / 26%);
        border-radius: 10px;
        transition:
            transform 0.14s ease,
            background-color 0.15s ease;
        cursor: pointer;

        &.is-accent {
            color: var(--on-accent-3);
            background: var(--accent-3);
            border-color: #111214;
        }

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                transform: translateY(-1px);
            }
        }

        &:disabled {
            opacity: 0.55;
            cursor: not-allowed;
        }
    }

    .hero-logout-btn {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: 7px;
        margin-left: auto;
        padding: 8px 14px;
        color: var(--on-accent-2);
        font-family: var(--ui);
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        background: var(--accent-2);
        border: 2px solid #111214;
        border-radius: 10px;
        box-shadow: 3px 3px 0 #111214;
        transition:
            transform 0.14s ease,
            box-shadow 0.14s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: 4px 4px 0 #111214;
                transform: translate(-1px, -1px);
            }
        }

        &:active {
            box-shadow: 1px 1px 0 #111214;
            transform: translate(1px, 1px);
        }
    }

    /* Section Heading */
    .section-heading-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .section-heading {
        margin: 0;
        font-family: var(--display);
        font-size: clamp(1.15rem, 2.2vw, 1.45rem);
        font-weight: 900;
        text-transform: uppercase;
    }

    /* Spine Cards Grid */
    .profile-grid {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
        align-items: stretch;
        gap: 18px;
    }

    .profile-side-col {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 18px;
        height: 100%;
    }

    .spine-card {
        display: flex;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: 16px;
        box-shadow: 5px 5px 0 var(--shadow);
        overflow: hidden;
    }

    .card-about {
        flex: 1 1 auto;
    }

    .spine-rail {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        flex-shrink: 0;
        width: 48px;
        padding: 14px 4px;
        border-right: 2.5px solid var(--border);
    }

    .spine-num {
        font-family: var(--display);
        font-size: 0.92rem;
        font-weight: 900;
    }

    .spine-green {
        color: var(--sp-green-ink);
        background: var(--sp-green);
    }

    .spine-yellow {
        color: var(--sp-yellow-ink);
        background: var(--sp-yellow);
    }

    .spine-purple {
        color: var(--sp-purple-ink);
        background: var(--sp-purple);
    }

    .spine-body {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
        padding: 16px;
    }

    .spine-title {
        margin: 0;
        font-family: var(--display);
        font-size: 0.96rem;
        font-weight: 900;
        line-height: 1.2;
        text-transform: uppercase;
    }

    .spine-desc {
        margin: 0;
        color: var(--muted);
        font-size: 0.84rem;
        line-height: 1.45;
    }

    /* Theme Card Control */
    .theme-control-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        padding: 10px 12px;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 12px;
    }

    .theme-current-label {
        font-family: var(--ui);
        font-size: 0.86rem;
        font-weight: 700;
    }

    .profile-theme-btn {
        position: relative;
        display: flex;
        align-items: center;
        flex-shrink: 0;
        width: 62px;
        height: 36px;
        padding: 3px;
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 999px;
        box-shadow: 3px 3px 0 var(--shadow);
        cursor: pointer;
    }

    .profile-theme-thumb {
        display: grid;
        place-items: center;
        width: 26px;
        height: 26px;
        background: var(--accent-3);
        border: 2px solid var(--border);
        border-radius: 50%;
        transition:
            transform 0.38s cubic-bezier(0.34, 1.56, 0.64, 1),
            background-color 0.25s ease;
        transform: translateX(0);

        svg {
            width: 14px;
            height: 14px;
            color: var(--border);
        }

        &.dark {
            background: var(--accent-2);
            transform: translateX(26px);

            svg {
                color: #0e0f12;
            }
        }
    }

    /* Project Links */
    .project-links {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: auto;
    }

    .project-link-btn {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: 6px;
        padding: 9px 14px;
        color: var(--ink);
        font-family: var(--ui);
        font-size: 0.8rem;
        font-weight: 700;
        text-decoration: none;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 10px;
        box-shadow: 2px 2px 0 var(--shadow);
        transition:
            transform 0.14s ease,
            background-color 0.15s ease;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                color: var(--on-accent-3);
                background: var(--accent-3);
                transform: translate(-1px, -1px);
            }
        }
    }

    /* Standalone Logout Button (mobile only; desktop logout lives inside hero) */
    .logout-footer {
        display: none;
        justify-content: center;
        padding-top: 6px;
    }

    .profile-logout-btn {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: 8px;
        width: 100%;
        padding: 12px 22px;
        color: var(--on-accent-2);
        font-family: var(--ui);
        font-size: 0.86rem;
        font-weight: 700;
        text-transform: uppercase;
        background: var(--accent-2);
        border: 2.5px solid var(--border);
        border-radius: 12px;
        box-shadow: 4px 4px 0 var(--shadow);
        transition:
            transform 0.14s ease,
            box-shadow 0.14s ease;
        cursor: pointer;

        &:active {
            box-shadow: 2px 2px 0 var(--shadow);
            transform: translate(1px, 1px);
        }
    }

    @media (max-width: 900px) {
        .profile-grid {
            grid-template-columns: 1fr;
        }

        .card-about {
            flex: 0 0 auto;
        }
    }

    @media (max-width: 768px) {
        .profile-page {
            gap: 16px;
            padding-top: 12px;
            padding-bottom: var(--mobile-dock-clearance);
        }

        .update-banner {
            padding: 14px;
        }

        .update-banner-btn {
            width: 100%;
        }

        .hero-inner {
            gap: 14px;
            padding: 14px 16px 16px;
        }

        .hero-user-row {
            gap: 12px;
        }

        .hero-avatar {
            width: 44px;
            height: 44px;
            font-size: 1.15rem;
            border-radius: 12px;
        }

        .hero-email {
            font-size: 0.92rem;
            line-height: 1.25;
        }

        .hero-stats {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 6px;
        }

        .stat-chip {
            flex-direction: column;
            gap: 1px;
            padding: 6px 4px;
            font-size: 0.66rem;
            line-height: 1.2;
        }

        .stat-val {
            font-family: var(--display);
            font-size: 0.92rem;
            font-weight: 900;
        }

        .hero-app-actions {
            display: block;
            padding-top: 12px;
        }

        .hero-update-buttons {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
            width: 100%;
        }

        .hero-action-btn {
            width: 100%;
            padding: 9px 10px;
            font-size: 0.76rem;

            &.is-primary-mobile {
                grid-column: 1 / -1;
            }
        }

        .hero-logout-btn {
            display: none;
        }

        .logout-footer {
            display: flex;
        }

        .spine-rail {
            width: 40px;
            padding: 12px 4px;
        }

        .spine-body {
            padding: 14px;
        }
    }
</style>
