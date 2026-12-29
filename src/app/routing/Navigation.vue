<script setup lang="ts">
    import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
    import { useRoute } from 'vue-router';

    import { useCardStore } from '@/stores';

    import { HOME_PATH, navItems, PLAN_PATH, REPETITION_PATH } from './constants';

    interface Props {
        mobile?: boolean;
        onLogout?: () => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        mobile: false,
        onLogout: undefined,
    });

    const route = useRoute();
    const cardStore = useCardStore();

    const dockRef = ref<HTMLElement | null>(null);
    const indicatorRef = ref<HTMLElement | null>(null);
    const noAnim = ref(true);
    let resizeObserver: ResizeObserver | null = null;

    const dueCount = computed(() => cardStore.dueCards.length);

    const isActive = (path: string) => {
        if (path === HOME_PATH) {
            return route.path === HOME_PATH || route.path.startsWith('/sections/');
        }
        return route.path === path;
    };

    const getDesktopLabel = (path: string, index: number, name: string) => {
        const prefix = String(index + 1).padStart(2, '0');
        if (path === REPETITION_PATH) {
            return `${prefix} ${name} (${dueCount.value})`;
        }
        return `${prefix} ${name}`;
    };

    const getMobileLabel = (path: string, name: string) => {
        if (path === REPETITION_PATH) return 'Повтор';
        return name;
    };

    const updateIndicator = (instant = false) => {
        const dock = dockRef.value;
        const ind = indicatorRef.value;
        if (!dock || !ind) return;

        const selector = props.mobile ? '.mobile-nav-btn.active' : '.nav-pill.active';
        const active = dock.querySelector<HTMLElement>(selector);
        if (!active || active.offsetWidth === 0) return;

        if (instant) {
            noAnim.value = true;
        }
        ind.style.width = `${active.offsetWidth}px`;
        ind.style.height = `${active.offsetHeight}px`;
        ind.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;

        if (instant) {
            requestAnimationFrame(() => {
                noAnim.value = false;
            });
        }
    };

    const handleResize = () => updateIndicator(true);

    watch(
        () => [route.path, dueCount.value] as const,
        async () => {
            await nextTick();
            updateIndicator(false);
        }
    );

    onMounted(async () => {
        await nextTick();
        updateIndicator(true);
        window.addEventListener('resize', handleResize);
        if (typeof ResizeObserver !== 'undefined' && dockRef.value) {
            resizeObserver = new ResizeObserver(() => updateIndicator(true));
            resizeObserver.observe(dockRef.value);
        }
        if (document.fonts && document.fonts.ready) {
            void document.fonts.ready.then(() => updateIndicator(true));
        }
    });

    onBeforeUnmount(() => {
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        resizeObserver = null;
    });
</script>

<template>
    <nav
        v-if="!mobile"
        ref="dockRef"
        class="nav-dock"
        aria-label="Основная навигация"
    >
        <div
            ref="indicatorRef"
            class="nav-indicator"
            :class="{ 'no-anim': noAnim }"
        />
        <RouterLink
            v-for="(item, index) in navItems"
            :key="item.path"
            :to="item.path"
            class="nav-pill"
            :class="{ active: isActive(item.path) }"
        >
            {{ getDesktopLabel(item.path, index, item.name) }}
        </RouterLink>
    </nav>

    <nav
        v-else
        class="mobile-bottom-dock"
        aria-label="Мобильная навигация"
    >
        <div
            ref="dockRef"
            class="mobile-dock-inner"
        >
            <div
                ref="indicatorRef"
                class="mobile-indicator"
                :class="{ 'no-anim': noAnim }"
            />
            <RouterLink
                v-for="item in navItems"
                :key="item.path"
                :to="item.path"
                class="mobile-nav-btn"
                :class="{ active: isActive(item.path) }"
            >
                <svg
                    v-if="item.path === HOME_PATH"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    aria-hidden="true"
                >
                    <path
                        d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-7l-2-2H5a2 2 0 0 0-2 2z"
                    />
                </svg>
                <svg
                    v-else-if="item.path === REPETITION_PATH"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    aria-hidden="true"
                >
                    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
                <svg
                    v-else-if="item.path === PLAN_PATH"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    aria-hidden="true"
                >
                    <rect
                        x="3"
                        y="4"
                        width="18"
                        height="18"
                        rx="2"
                    />
                    <line
                        x1="16"
                        y1="2"
                        x2="16"
                        y2="6"
                    />
                    <line
                        x1="8"
                        y1="2"
                        x2="8"
                        y2="6"
                    />
                    <line
                        x1="3"
                        y1="10"
                        x2="21"
                        y2="10"
                    />
                </svg>
                <span>{{ getMobileLabel(item.path, item.name) }}</span>
            </RouterLink>

            <button
                type="button"
                class="mobile-nav-btn"
                aria-label="Выйти из аккаунта"
                @click="onLogout?.()"
            >
                <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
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
                <span>Выйти</span>
            </button>
        </div>
    </nav>
</template>

<style scoped lang="scss">
    .nav-dock {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .nav-indicator {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 0;
        background: var(--accent-3);
        border: 2px solid var(--border);
        border-radius: 999px;
        transition:
            transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
            width 0.28s cubic-bezier(0.22, 1, 0.36, 1),
            height 0.28s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: none;
        will-change: transform, width, height;

        &.no-anim {
            transition: none;
        }
    }

    .nav-pill {
        position: relative;
        z-index: 1;
        padding: 8px 15px;
        color: var(--ink);
        font-family: var(--mono);
        font-size: 0.74rem;
        font-weight: 700;
        text-transform: uppercase;
        background: transparent;
        border: none;
        border-radius: 999px;
        transition: color 0.22s ease;
        white-space: nowrap;
        cursor: pointer;

        &.active {
            color: var(--on-accent-3);
        }
    }

    .mobile-bottom-dock {
        position: fixed;
        right: 12px;
        bottom: calc(12px + env(safe-area-inset-bottom, 0px));
        left: 12px;
        z-index: 95;
        display: none;
        padding: 5px;
        background: var(--surface-glass);
        border: 2px solid var(--border);
        border-radius: 20px;
        box-shadow: 4px 4px 0 var(--shadow);
        backdrop-filter: blur(16px);
    }

    .mobile-dock-inner {
        position: relative;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 4px;
    }

    .mobile-indicator {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 0;
        background: var(--accent-3);
        border: 2px solid var(--border);
        border-radius: 14px;
        transition:
            transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
            width 0.28s cubic-bezier(0.22, 1, 0.36, 1),
            height 0.28s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: none;

        &.no-anim {
            transition: none;
        }
    }

    .mobile-nav-btn {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        padding: 8px 4px;
        color: var(--ink);
        font-family: var(--mono);
        font-size: 0.62rem;
        font-weight: 700;
        text-transform: uppercase;
        background: transparent;
        border: none;
        border-radius: 14px;
        cursor: pointer;

        &.active {
            color: var(--on-accent-3);
        }
    }

    @media (max-width: 768px) {
        .mobile-bottom-dock {
            display: block;
        }
    }
</style>
