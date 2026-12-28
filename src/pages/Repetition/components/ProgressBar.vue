<script setup lang="ts">
    import { computed } from 'vue';

    import CustomText from '@/shared/ui/components/CustomText.vue';

    interface Props {
        completed: number;
        total: number;
    }

    const props = defineProps<Props>();

    const progressPercentage = computed(() => {
        if (props.total <= 0) return 0;
        const clamped = Math.min(Math.max(props.completed, 0), props.total);
        return Math.round((clamped / props.total) * 100);
    });
</script>

<template>
    <div
        class="progressBar"
        role="progressbar"
        :aria-valuenow="completed"
        :aria-valuemin="0"
        :aria-valuemax="total"
    >
        <div class="numbers">
            <CustomText :text="`${completed}`" />
            <CustomText
                class="slash"
                text="/"
            />
            <CustomText :text="`${total}`" />
        </div>
        <div class="progressContainer">
            <div
                class="progressFill"
                :style="{ width: `${progressPercentage}%` }"
            ></div>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .progressBar {
        display: flex;
        align-items: center;
        gap: var(--gap-2);
        flex-shrink: 0;

        background-color: var(--bg-white);
        border-radius: var(--radius-2xl);
        padding: var(--padding-2) var(--padding-3);
        box-shadow: var(--shadow-md);

        .numbers {
            display: flex;
            gap: var(--gap-1);

            .slash {
                color: var(--text-purple-200);
            }
        }

        .progressContainer {
            width: 5rem;
            height: 6px;
            background-color: var(--bg-purple-100);
            border-radius: var(--radius-lg);
            overflow: hidden;

            .progressFill {
                height: 100%;
                background: linear-gradient(0.25turn, var(--bg-purple-400), var(--bg-pink-500));
                border-radius: 4px;
                transition: width 0.3s ease;
                min-width: 0;
            }
        }
    }
</style>
