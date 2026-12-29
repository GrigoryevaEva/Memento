<script setup lang="ts">
    import { computed } from 'vue';

    const MAX_VISIBLE_SEGMENTS = 20;

    interface Props {
        completed: number;
        total: number;
    }

    const props = defineProps<Props>();

    const batchInfo = computed(() => {
        const total = Math.max(0, props.total);
        const completed = Math.min(Math.max(0, props.completed), total);

        if (total === 0) {
            return { size: 0, completedInBatch: 0, batchIndex: 0 };
        }

        const batchIndex =
            completed >= total
                ? Math.floor((total - 1) / MAX_VISIBLE_SEGMENTS)
                : Math.floor(completed / MAX_VISIBLE_SEGMENTS);
        const batchStart = batchIndex * MAX_VISIBLE_SEGMENTS;
        const size = Math.min(MAX_VISIBLE_SEGMENTS, Math.max(0, total - batchStart));
        const completedInBatch = Math.min(size, Math.max(0, completed - batchStart));

        return { size, completedInBatch, batchIndex };
    });

    const segments = computed(() => {
        const { size, completedInBatch } = batchInfo.value;
        return Array.from({ length: size }, (_, idx) => {
            if (idx < completedInBatch) return 'done';
            if (idx === completedInBatch) return 'cur';
            return '';
        });
    });
</script>

<template>
    <div
        class="block-progress"
        role="progressbar"
        :aria-valuenow="completed"
        aria-valuemin="0"
        :aria-valuemax="total"
    >
        <div
            v-for="(state, idx) in segments"
            :key="`${batchInfo.batchIndex}-${idx}`"
            class="bp"
            :class="state"
        />
    </div>
</template>

<style scoped lang="scss">
    .block-progress {
        display: flex;
        flex-shrink: 0;
        gap: 6px;
        width: 100%;
        margin-bottom: 14px;
    }

    .bp {
        flex: 1;
        height: 12px;
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 4px;
        transition:
            background-color 0.25s ease,
            transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);

        &.done {
            background: var(--ok);
        }

        &.cur {
            background: var(--accent-2);
            transform: scaleY(1.15);
        }
    }
</style>
