<script setup lang="ts">
    import { useNotificationStore } from '@/stores';

    import CustomButton from './CustomButton.vue';
    import CustomText from './CustomText.vue';

    const notificationStore = useNotificationStore();
</script>

<template>
    <div
        v-if="notificationStore.items.length"
        class="toastStack"
        role="status"
        aria-live="polite"
    >
        <div
            v-for="item in notificationStore.items"
            :key="item.id"
            class="toast"
            :class="item.type"
        >
            <CustomText
                class="toastText"
                :text="item.message"
                size="sm"
            />
            <CustomButton
                icon="x"
                theme="transparent"
                aria-label="Закрыть уведомление"
                :shadow="false"
                :when-click="() => notificationStore.dismiss(item.id)"
            />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .toastStack {
        position: fixed;
        top: 5rem;
        right: 1.25rem;
        z-index: 300;

        display: flex;
        flex-direction: column;
        gap: var(--gap-2);

        width: min(24rem, calc(100% - 2.5rem));
        pointer-events: none;
    }

    .toast {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--gap-2);

        padding: var(--padding-3) var(--padding-4);
        border-radius: var(--radius-2xl);
        box-shadow: var(--shadow-lg);
        pointer-events: auto;

        &.error {
            background-color: var(--bg-red-100);
            border: 1px solid var(--bg-red-200);

            .toastText {
                color: var(--text-red-700);
            }
        }

        &.success {
            background-color: var(--bg-green-100);
            border: 1px solid var(--bg-green-200);

            .toastText {
                color: var(--text-green-800);
            }
        }

        &.info {
            background-color: var(--bg-purple-100);
            border: 1px solid var(--border-purple-200);

            .toastText {
                color: var(--text-purple-800);
            }
        }
    }
</style>
