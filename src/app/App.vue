<script setup lang="ts">
    import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import CommandPalette from '@/shared/ui/components/CommandPalette.vue';
    import DataStateCard from '@/shared/ui/components/DataStateCard.vue';
    import NotificationSettingsModal from '@/shared/ui/components/NotificationSettingsModal.vue';
    import ReleaseNotesModal from '@/shared/ui/components/ReleaseNotesModal.vue';
    import ToastContainer from '@/shared/ui/components/ToastContainer.vue';

    import { useAppUpdate, useTheme } from '@/composables';
    import { useAuthStore, useCardStore, useSectionStore } from '@/stores';

    import { AUTH_PATH, HOME_PATH, PROFILE_PATH } from './routing/constants';
    import Navigation from './routing/Navigation.vue';

    const route = useRoute();
    const router = useRouter();
    const authStore = useAuthStore();
    const cardStore = useCardStore();
    const sectionStore = useSectionStore();
    const { isDark, initTheme, syncThemeColor, toggleTheme } = useTheme();
    const { initUpdateChecks } = useAppUpdate();
    let stopUpdateChecks: (() => void) | null = null;

    const isShellReady = computed(() => authStore.isInitialized && !authStore.bootstrapError);
    const showAuthShell = computed(() => isShellReady.value && authStore.isAuthenticated);

    watch(
        [isShellReady, isDark],
        ([ready]) => {
            syncThemeColor(ready);
        },
        { immediate: true }
    );

    const commandPaletteRef = ref<InstanceType<typeof CommandPalette> | null>(null);
    const notificationModalRef = ref<InstanceType<typeof NotificationSettingsModal> | null>(null);
    const giantCurveRef = ref<SVGSVGElement | null>(null);
    const viewsStageRef = ref<HTMLElement | null>(null);
    const showScrollTop = ref(false);
    const isLogoutConfirmOpen = ref(false);
    const guestInfoTriggerSeq = ref(0);
    const guestInfoTriggerEl = ref<HTMLElement | null>(null);

    const updateScrollTopVisibility = () => {
        const stageScroll = viewsStageRef.value?.scrollTop ?? 0;
        const winScroll = typeof window !== 'undefined' ? window.scrollY : 0;
        showScrollTop.value = Math.max(stageScroll, winScroll) > 240;
    };

    const handleScrollToTop = () => {
        if (viewsStageRef.value && viewsStageRef.value.scrollTop > 0) {
            viewsStageRef.value.scrollTo({ top: 0, behavior: 'smooth' });
        }
        if (typeof window !== 'undefined' && window.scrollY > 0) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    watch(
        () => route.fullPath,
        () => {
            if (viewsStageRef.value) {
                viewsStageRef.value.scrollTop = 0;
            }
            showScrollTop.value = false;
        }
    );

    provide('guestInfoControl', {
        triggerSeq: guestInfoTriggerSeq,
        triggerEl: guestInfoTriggerEl,
    });

    const handleRequestLogout = () => {
        isLogoutConfirmOpen.value = true;
    };

    provide('requestLogout', handleRequestLogout);

    const handleOpenGuestInfo = (e: MouseEvent) => {
        guestInfoTriggerEl.value = e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
        guestInfoTriggerSeq.value += 1;
    };

    const handleMouseMove = (e: MouseEvent) => {
        const el = giantCurveRef.value;
        if (!el) return;
        const nx = (e.clientX / window.innerWidth - 0.5) * 16;
        const ny = (e.clientY / window.innerHeight - 0.5) * 12;
        el.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
    };

    const flushAllPendingDeletes = () => {
        cardStore.flushPendingDeletes();
        sectionStore.flushPendingDeletes();
    };

    const handleVisibilityChange = () => {
        if (document.visibilityState === 'hidden') {
            flushAllPendingDeletes();
        }
    };

    onMounted(() => {
        initTheme();
        stopUpdateChecks = initUpdateChecks();
        authStore.bindUnauthorizedHandler(() => {
            if (router.currentRoute.value.path !== AUTH_PATH) {
                void router.push(AUTH_PATH);
            }
        });

        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!prefersReducedMotion) {
            window.addEventListener('mousemove', handleMouseMove, { passive: true });
        }
        window.addEventListener('scroll', updateScrollTopVisibility, { passive: true });
        window.addEventListener('pagehide', flushAllPendingDeletes);
        document.addEventListener('visibilitychange', handleVisibilityChange);
    });

    onBeforeUnmount(() => {
        stopUpdateChecks?.();
        stopUpdateChecks = null;
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('scroll', updateScrollTopVisibility);
        window.removeEventListener('pagehide', flushAllPendingDeletes);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
    });

    const handleLogoClick = () => {
        if (authStore.isAuthenticated) {
            void router.push(HOME_PATH);
        }
    };

    const handleCancelLogout = () => {
        isLogoutConfirmOpen.value = false;
    };

    const handleConfirmLogout = async () => {
        isLogoutConfirmOpen.value = false;
        await authStore.logout();
        await router.push(AUTH_PATH);
    };

    const handleToggleTheme = (e: MouseEvent) => {
        toggleTheme(e, (next) => {
            if (authStore.isAuthenticated) {
                void authStore.updateTheme(next);
            }
        });
    };

    const handleOpenSearch = (e: MouseEvent) => {
        const trigger = e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
        void commandPaletteRef.value?.open(trigger);
    };

    const handleOpenNotifications = () => {
        void notificationModalRef.value?.open();
    };

    const handleRetryBootstrap = async () => {
        await authStore.retryBootstrap();
        if (authStore.isAuthenticated && route.path === AUTH_PATH) {
            await router.push(HOME_PATH);
        } else if (!authStore.isAuthenticated && !authStore.bootstrapError) {
            await router.push(AUTH_PATH);
        }
    };

    const handleContinueToLogin = () => {
        authStore.dismissBootstrapError();
        void router.push(AUTH_PATH);
    };
</script>

<template>
    <div
        class="app-root"
        :class="{
            'guest-mode': !authStore.isAuthenticated,
            'is-bootstrapping': !isShellReady,
            'has-auth-dock': showAuthShell,
        }"
    >
        <div
            id="themeWave"
            class="theme-wave"
            aria-hidden="true"
        />

        <div
            class="bg-decor-layer"
            aria-hidden="true"
        >
            <svg
                ref="giantCurveRef"
                class="giant-curve"
                viewBox="0 0 900 500"
                fill="none"
                aria-hidden="true"
            >
                <path
                    d="M-20 40 C 140 280, 220 350, 320 365 L 320 75 C 480 210, 610 250, 740 265 L 740 90 C 820 140, 880 165, 960 175"
                    stroke="var(--curve-bg-stroke)"
                    stroke-width="44"
                    stroke-linecap="square"
                />
            </svg>
        </div>

        <div class="shell">
            <header
                v-if="isShellReady"
                class="brand-masthead"
            >
                <div class="brand-left">
                    <button
                        type="button"
                        class="wordmark"
                        :class="{ clickable: authStore.isAuthenticated }"
                        @click="handleLogoClick"
                    >
                        MEMENTO<span>.</span>
                    </button>
                    <div
                        v-if="authStore.isAuthenticated"
                        class="issue-tag"
                    >
                        КРИВАЯ ЭББИНГАУЗА
                    </div>
                </div>

                <div class="brand-right">
                    <button
                        v-if="!authStore.isAuthenticated"
                        id="mobileInfoTrigger"
                        type="button"
                        class="mobile-info-icon-btn"
                        title="О сервисе Memento"
                        aria-label="О сервисе Memento"
                        @click="handleOpenGuestInfo"
                    >
                        <svg
                            width="17"
                            height="17"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.4"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <circle
                                cx="12"
                                cy="12"
                                r="10"
                            />
                            <line
                                x1="12"
                                y1="16"
                                x2="12"
                                y2="12"
                            />
                            <line
                                x1="12"
                                y1="8"
                                x2="12.01"
                                y2="8"
                            />
                        </svg>
                    </button>

                    <button
                        v-if="authStore.isAuthenticated"
                        id="mobileSearchTrigger"
                        type="button"
                        class="mobile-search-btn"
                        aria-label="Поиск"
                        @click="handleOpenSearch"
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.6"
                            aria-hidden="true"
                        >
                            <circle
                                cx="11"
                                cy="11"
                                r="7"
                            />
                            <path d="m20 20-3.5-3.5" />
                        </svg>
                        <span>Поиск</span>
                    </button>

                    <button
                        v-if="authStore.isAuthenticated"
                        id="notificationsTrigger"
                        type="button"
                        class="notif-icon-btn"
                        title="Уведомления и календарь"
                        aria-label="Уведомления и календарь"
                        @click="handleOpenNotifications"
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.3"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        class="theme-toggle"
                        title="Переключить светлую / тёмную тему"
                        aria-label="Смена темы"
                        @click="handleToggleTheme"
                    >
                        <span
                            class="theme-thumb"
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

                    <button
                        v-if="authStore.isAuthenticated"
                        type="button"
                        class="mobile-logout-btn"
                        title="Выйти из аккаунта"
                        aria-label="Выйти из аккаунта"
                        @click="handleRequestLogout"
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.3"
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
                    </button>
                </div>
            </header>

            <div
                v-if="showAuthShell"
                class="sticky-nav-wrap"
            >
                <Navigation />

                <div class="nav-right-cluster">
                    <button
                        id="searchTrigger"
                        type="button"
                        class="search-trigger"
                        title="Быстрый поиск (Ctrl+K)"
                        @click="handleOpenSearch"
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.6"
                            aria-hidden="true"
                        >
                            <circle
                                cx="11"
                                cy="11"
                                r="7"
                            />
                            <path d="m20 20-3.5-3.5" />
                        </svg>
                        <span>Поиск</span>
                        <span class="kbd-chip">⌘K</span>
                    </button>

                    <div
                        class="user-pill"
                        title="Профиль и выход"
                    >
                        <RouterLink
                            v-if="authStore.email"
                            :to="PROFILE_PATH"
                            class="user-email"
                            title="Открыть профиль"
                        >
                            {{ authStore.email }}
                        </RouterLink>
                        <button
                            type="button"
                            class="logout-icon-btn"
                            title="Выйти из аккаунта"
                            aria-label="Выйти из аккаунта"
                            @click="handleRequestLogout"
                        >
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2.4"
                                stroke-linecap="round"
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
                        </button>
                    </div>
                </div>
            </div>

            <main
                ref="viewsStageRef"
                class="views-stage"
                @scroll.passive="updateScrollTopVisibility"
            >
                <div
                    v-if="!authStore.isInitialized"
                    class="bootstrap-loader"
                >
                    <div class="loader-wordmark">MEMENTO<span>.</span></div>
                    <div class="loader-sub">Загрузка данных…</div>
                </div>

                <DataStateCard
                    v-else-if="authStore.bootstrapError"
                    mode="error"
                    title="Нет связи с сервером"
                    :description="authStore.bootstrapError"
                    action-label="Повторить"
                    secondary-action-label="Перейти ко входу"
                    @retry="handleRetryBootstrap"
                    @secondary="handleContinueToLogin"
                />

                <RouterView
                    v-else
                    v-slot="{ Component }"
                >
                    <Transition
                        name="page-fade"
                        mode="out-in"
                    >
                        <component :is="Component" />
                    </Transition>
                </RouterView>
            </main>
        </div>

        <Transition name="scroll-top-fade">
            <button
                v-if="showAuthShell && showScrollTop"
                type="button"
                class="scroll-top-btn"
                title="Вернуться наверх"
                aria-label="Вернуться наверх"
                @click="handleScrollToTop"
            >
                <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <polyline points="18 15 12 9 6 15" />
                </svg>
            </button>
        </Transition>

        <Navigation
            v-if="showAuthShell"
            mobile
        />

        <Teleport to="body">
            <Transition name="modal-fade">
                <div
                    v-if="isLogoutConfirmOpen"
                    class="modal-backdrop visible"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Подтверждение выхода"
                    @click.self="handleCancelLogout"
                >
                    <div class="dialog-box logout-confirm-box">
                        <div class="dialog-head">
                            <h2>Выйти из аккаунта?</h2>
                            <button
                                type="button"
                                class="btn-outline logout-close-btn"
                                aria-label="Закрыть"
                                @click="handleCancelLogout"
                            >
                                ✕
                            </button>
                        </div>
                        <p class="logout-confirm-text">
                            Текущая сессия будет завершена. Ваши разделы и карточки останутся
                            сохранены.
                        </p>
                        <div class="dialog-actions">
                            <button
                                type="button"
                                class="btn-block logout-confirm-btn"
                                @click="handleConfirmLogout"
                            >
                                Выйти
                            </button>
                            <button
                                type="button"
                                class="btn-outline"
                                @click="handleCancelLogout"
                            >
                                Отмена
                            </button>
                        </div>
                    </div>
                </div>
            </Transition>
        </Teleport>

        <CommandPalette
            v-if="showAuthShell"
            ref="commandPaletteRef"
        />

        <NotificationSettingsModal
            v-if="showAuthShell"
            ref="notificationModalRef"
        />

        <ReleaseNotesModal v-if="showAuthShell" />

        <ToastContainer />
    </div>
</template>

<style scoped lang="scss">
    .app-root {
        position: relative;
        display: flex;
        flex-direction: column;
        width: 100%;
        min-height: 100dvh;
        padding-bottom: 24px;
        overflow-x: clip;

        &.guest-mode {
            padding-bottom: 24px;
        }

        &.is-bootstrapping {
            padding-bottom: 0;
        }
    }

    .theme-wave {
        position: fixed;
        z-index: 9999;
        inset: 0;
        opacity: 0;
        pointer-events: none;
        clip-path: circle(0 at 50% 50%);
    }

    .bg-decor-layer {
        position: fixed;
        z-index: 0;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
    }

    .giant-curve {
        position: absolute;
        top: -30px;
        right: -110px;
        width: min(940px, 86vw);
        height: 520px;
        opacity: var(--curve-bg-opacity);
        transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: none;
        will-change: transform;
    }

    .shell {
        position: relative;
        z-index: 2;
        display: flex;
        flex: 1 0 auto;
        flex-direction: column;
        width: 100%;
        max-width: 1200px;
        margin: 0 auto;
        padding: 18px 24px 0;
    }

    .brand-masthead {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding-bottom: 16px;
    }

    .guest-mode .brand-masthead {
        padding-bottom: 10px;
    }

    .brand-left {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 14px;
    }

    .wordmark {
        color: var(--ink);
        font-family: var(--display);
        font-size: clamp(2.1rem, 6.2vw, 4.9rem);
        font-weight: 900;
        line-height: 0.86;
        letter-spacing: -0.04em;
        user-select: none;
        cursor: default;

        &.clickable {
            cursor: pointer;
        }

        span {
            color: var(--accent-2);
        }
    }

    .brand-right {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .issue-tag {
        padding: 5px 11px;
        color: var(--on-accent-3);
        font-family: var(--ui);
        font-size: 0.74rem;
        font-weight: 700;
        text-transform: uppercase;
        background: var(--accent-3);
        border: 2px solid var(--border);
        border-radius: 6px;
        transform: rotate(1.2deg);
    }

    .theme-toggle {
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

    .notif-icon-btn {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 36px;
        height: 36px;
        color: var(--ink);
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 50%;
        box-shadow: 3px 3px 0 var(--shadow);
        transition:
            transform 0.14s ease,
            background-color 0.15s ease,
            color 0.15s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                color: var(--on-accent-3);
                background: var(--accent-3);
                transform: translateY(-1px);
            }
        }
    }

    .theme-thumb {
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
            transition: transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
    }

    .theme-thumb.dark {
        background: var(--accent-2);
        transform: translateX(26px);

        svg {
            color: #0e0f12;
            transform: rotate(-28deg);
        }
    }

    .sticky-nav-wrap {
        position: sticky;
        top: 12px;
        z-index: 80;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 26px;
        padding: 8px 10px;
        background: var(--surface-glass);
        border: 2px solid var(--border);
        border-radius: 999px;
        box-shadow: 5px 5px 0 var(--shadow);
        transition: box-shadow 0.2s ease;
        backdrop-filter: blur(14px);
    }

    .nav-right-cluster {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .search-trigger {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 7px 13px;
        color: var(--ink);
        font-family: var(--ui);
        font-size: 0.8rem;
        font-weight: 600;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 999px;
        transition:
            transform 0.16s ease,
            opacity 0.18s ease,
            box-shadow 0.16s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: 2px 2px 0 var(--shadow);
                transform: translateY(-1px);
            }
        }

        &.morphed-out {
            opacity: 0;
            pointer-events: none;
        }
    }

    .kbd-chip {
        padding: 1px 5px;
        font-size: 0.64rem;
        background: var(--surface);
        border: 1.5px solid var(--border);
        border-radius: 5px;
    }

    .user-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        max-width: 240px;
        padding: 4px 4px 4px 12px;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 999px;
    }

    .user-email {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.69rem;
        font-weight: 700;
        text-decoration: none;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                color: var(--ink);
            }
        }
    }

    .logout-icon-btn {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 28px;
        height: 28px;
        color: var(--ink);
        background: var(--surface);
        border: 1.5px solid var(--border);
        border-radius: 50%;
        transition:
            background-color 0.15s ease,
            color 0.15s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                color: var(--on-accent-2);
                background: var(--accent-2);
            }
        }
    }

    .mobile-info-icon-btn {
        display: none;
        place-items: center;
        flex-shrink: 0;
        width: 36px;
        height: 36px;
        color: var(--ink);
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 50%;
        box-shadow: 3px 3px 0 var(--shadow);
        transition:
            transform 0.14s ease,
            background-color 0.15s ease,
            opacity 0.18s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                background: var(--accent-3);
                color: var(--on-accent-3);
            }
        }

        &.morphed-out {
            opacity: 0;
            pointer-events: none;
        }
    }

    .mobile-search-btn {
        display: none;
        align-items: center;
        flex-shrink: 0;
        gap: 6px;
        height: 36px;
        padding: 0 12px;
        color: var(--ink);
        font-family: var(--ui);
        font-size: 0.78rem;
        font-weight: 600;
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 999px;
        box-shadow: 3px 3px 0 var(--shadow);
        cursor: pointer;

        &.morphed-out {
            opacity: 0;
            pointer-events: none;
        }
    }

    .mobile-logout-btn {
        display: none;
        place-items: center;
        flex-shrink: 0;
        width: 36px;
        height: 36px;
        color: var(--ink);
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 50%;
        box-shadow: 3px 3px 0 var(--shadow);
        transition:
            transform 0.14s ease,
            background-color 0.15s ease,
            color 0.15s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                color: var(--on-accent-2);
                background: var(--accent-2);
                transform: translateY(-1px);
            }
        }
    }

    .logout-confirm-box {
        width: min(420px, 100%);
    }

    .logout-close-btn {
        padding: 6px 11px;
    }

    .logout-confirm-text {
        color: var(--muted);
        font-size: 0.94rem;
        line-height: 1.5;
    }

    .logout-confirm-btn {
        color: var(--on-accent-2);
        background: var(--accent-2);
    }

    .views-stage {
        position: relative;
        display: flex;
        flex: 1 0 auto;
        flex-direction: column;
        width: 100%;
    }

    .scroll-top-btn {
        position: fixed;
        right: 24px;
        bottom: 24px;
        z-index: 90;
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        padding: 0;
        color: var(--on-accent-3);
        background: var(--accent-3);
        border: 2.5px solid var(--border);
        border-radius: 50%;
        box-shadow: 4px 4px 0 var(--shadow);
        transition:
            transform 0.16s ease,
            box-shadow 0.16s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: 5px 5px 0 var(--shadow);
                transform: translate(-1px, -2px);
            }
        }

        &:active {
            box-shadow: 2px 2px 0 var(--shadow);
            transform: translate(1px, 1px);
        }
    }

    .scroll-top-fade-enter-active,
    .scroll-top-fade-leave-active {
        transition:
            opacity 0.2s ease,
            transform 0.22s cubic-bezier(0.22, 1.2, 0.36, 1);
    }

    .scroll-top-fade-enter-from,
    .scroll-top-fade-leave-to {
        opacity: 0;
        transform: translateY(12px) scale(0.85);
    }

    .bootstrap-loader {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 14px;
        min-height: calc(100dvh - 36px);
    }

    .loader-wordmark {
        font-family: var(--display);
        font-size: clamp(2rem, 5vw, 3.2rem);
        font-weight: 900;
        letter-spacing: -0.04em;

        span {
            color: var(--accent-2);
        }
    }

    .loader-sub {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    @media (max-width: 960px) {
        .user-email {
            display: none;
        }

        .user-pill {
            padding: 3px;
        }

        .mobile-info-icon-btn {
            display: grid;
        }
    }

    @media (max-width: 768px) {
        .app-root {
            position: fixed;
            inset: 0;
            display: flex;
            flex-direction: column;
            width: 100%;
            height: 100%;
            min-height: 0;
            padding-bottom: 0;
            overflow: hidden;

            &.guest-mode,
            &.is-bootstrapping {
                --mobile-dock-clearance: 16px;

                padding-bottom: 0;
            }
        }

        .shell {
            display: flex;
            flex: 1 1 auto;
            flex-direction: column;
            width: 100%;
            min-height: 0;
            padding: 0;
            overflow: hidden;
        }

        .sticky-nav-wrap {
            display: none;
        }

        .mobile-info-icon-btn {
            display: grid;
        }

        .mobile-search-btn {
            display: inline-flex;
            justify-content: center;
            width: 36px;
            height: 36px;
            padding: 0;

            span {
                display: none;
            }
        }

        .mobile-logout-btn {
            display: none;
        }

        .has-auth-dock .notif-icon-btn,
        .has-auth-dock .theme-toggle {
            display: none;
        }

        .brand-masthead {
            position: fixed;
            top: 0;
            right: 0;
            left: 0;
            z-index: 90;
            flex: 0 0 auto;
            flex-wrap: nowrap;
            gap: 8px;
            min-height: var(--mobile-header-height);
            margin: 0;
            padding: calc(10px + env(safe-area-inset-top, 0px)) 14px 10px;
            background-color: var(--surface);
            border-bottom: 2px solid var(--border);
            touch-action: none;
        }

        .guest-mode .brand-masthead {
            padding-bottom: 10px;
        }

        .brand-left {
            flex: 1 1 auto;
            min-width: 0;
        }

        .views-stage {
            display: flex;
            flex: 1 1 auto;
            flex-direction: column;
            width: 100%;
            min-height: 0;
            padding: var(--mobile-header-height) 16px 0;
            overflow-x: hidden;
            overflow-y: auto;
            overscroll-behavior-x: none;
            overscroll-behavior-y: contain;
            touch-action: pan-y;
            -webkit-overflow-scrolling: touch;
        }

        .is-bootstrapping .views-stage {
            padding-top: 0;
        }

        .scroll-top-btn {
            right: 16px;
            bottom: calc(var(--mobile-dock-height) + var(--mobile-dock-bottom) + 14px);
            width: 44px;
            height: 44px;
        }

        .bootstrap-loader {
            flex: 1 1 auto;
            min-height: 100%;
        }

        .brand-right {
            flex-shrink: 0;
            gap: 8px;
        }

        .wordmark {
            font-size: clamp(1.05rem, 4.4vw, 1.65rem);
            white-space: nowrap;
        }

        .issue-tag {
            display: none;
        }
    }

    @media (max-width: 360px) {
        .brand-masthead {
            gap: 6px;
            padding: calc(10px + env(safe-area-inset-top, 0px)) 12px 10px;
        }

        .brand-right {
            gap: 6px;
        }

        .wordmark {
            font-size: clamp(0.92rem, 4.2vw, 1.05rem);
        }
    }
</style>
