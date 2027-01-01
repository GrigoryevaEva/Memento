<script setup lang="ts">
    import { type NotificationItem, useNotificationStore } from '@/stores';

    const notificationStore = useNotificationStore();

    const handleAction = (item: NotificationItem) => {
        item.onAction?.();
        notificationStore.dismiss(item.id);
    };
</script>

<template>
    <Teleport to="body">
        <TransitionGroup
            tag="div"
            name="toast-slide"
            class="toast-stack"
            role="status"
            aria-live="polite"
        >
            <div
                v-for="item in notificationStore.items"
                :key="item.id"
                class="toast"
                :class="item.type"
            >
                <span class="toast-msg">{{ item.message }}</span>
                <div class="toast-controls">
                    <button
                        v-if="item.actionLabel && item.onAction"
                        type="button"
                        class="toast-act"
                        @click="handleAction(item)"
                    >
                        {{ item.actionLabel }}
                    </button>
                    <button
                        type="button"
                        class="toast-close"
                        aria-label="Закрыть уведомление"
                        @click="notificationStore.dismiss(item.id)"
                    >
                        ✕
                    </button>
                </div>
            </div>
        </TransitionGroup>
    </Teleport>
</template>

<style scoped lang="scss">
    .toast-stack {
        position: fixed;
        right: 20px;
        bottom: 24px;
        z-index: 1200;
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: min(390px, calc(100% - 32px));
        pointer-events: none;
    }

    .toast {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 13px 16px;
        color: var(--ink);
        font-size: 0.84rem;
        font-weight: 600;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: 12px;
        box-shadow: 5px 5px 0 var(--shadow);
        pointer-events: auto;

        &.error {
            color: var(--on-accent-2);
            background: var(--accent-2);
        }

        &.success {
            color: var(--on-ok);
            background: var(--ok);
        }
    }

    .toast-msg {
        line-height: 1.35;
    }

    .toast-controls {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
    }

    .toast-act {
        padding: 5px 10px;
        color: inherit;
        font-family: var(--mono);
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        background: transparent;
        border: 1.5px solid currentcolor;
        border-radius: 7px;
        white-space: nowrap;
        cursor: pointer;
    }

    .toast-close {
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        color: inherit;
        font-family: var(--mono);
        font-size: 0.78rem;
        font-weight: 700;
        opacity: 0.8;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                opacity: 1;
            }
        }
    }

    .toast-slide-enter-active,
    .toast-slide-leave-active {
        transition:
            opacity 0.24s ease,
            transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .toast-slide-enter-from {
        opacity: 0;
        transform: translateY(14px) scale(0.96);
    }

    .toast-slide-leave-to {
        opacity: 0;
        transform: translateY(10px) scale(0.96);
    }

    @media (max-width: 768px) {
        .toast-stack {
            right: 12px;
            bottom: calc(var(--mobile-dock-height) + var(--mobile-dock-bottom) + 14px);
            left: 12px;
            width: auto;
        }
    }
</style>
