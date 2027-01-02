<script setup lang="ts">
    import { nextTick, onBeforeUnmount, ref } from 'vue';

    import NotificationSettingsContent from './NotificationSettingsContent.vue';

    const isOpen = ref(false);
    const contentRef = ref<InstanceType<typeof NotificationSettingsContent> | null>(null);

    const handleKeydown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && isOpen.value) {
            close();
        }
    };

    const open = async () => {
        isOpen.value = true;
        window.addEventListener('keydown', handleKeydown);
        await nextTick();
        await contentRef.value?.loadSettings();
    };

    const close = () => {
        isOpen.value = false;
        window.removeEventListener('keydown', handleKeydown);
    };

    onBeforeUnmount(() => {
        window.removeEventListener('keydown', handleKeydown);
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

                <NotificationSettingsContent ref="contentRef" />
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
</style>
