<script setup lang="ts">
    import { computed } from 'vue';
    import { useRouter } from 'vue-router';

    import { CARDS_PATH } from '@/app/routing/constants';

    import { type Card, formatDayMonth, formatRelativeTimeRu, formatWeekDay } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    interface Props {
        card: Card;
    }

    const props = defineProps<Props>();

    const cardStore = useCardStore();
    const sectionStore = useSectionStore();
    const router = useRouter();

    const handleTransferToCards = () =>
        router.push({
            path: CARDS_PATH(props.card.sectionId),
            query: { openCard: props.card.id },
        });

    const status = computed(() => cardStore.getCardStatus(props.card));
    const statusClass = computed(() => {
        if (status.value === 'overdue') return 'overdue';
        if (status.value === 'ready') return 'ready';
        return 'ok';
    });

    const relativeTime = computed(() =>
        formatRelativeTimeRu(props.card.repeatInfo.nextRepeat, cardStore.nowMs)
    );
    const dayMonth = computed(() => formatDayMonth(props.card.repeatInfo.nextRepeat));
    const weekDay = computed(() => formatWeekDay(props.card.repeatInfo.nextRepeat));
    const sectionName = computed(
        () => sectionStore.getSectionById(props.card.sectionId)?.name ?? ''
    );
</script>

<template>
    <button
        type="button"
        class="plan-strip"
        @click="handleTransferToCards"
    >
        <div class="plan-date-col">
            <div class="plan-day">{{ dayMonth }}</div>
            <div class="plan-weekday">{{ weekDay }}</div>
        </div>

        <div class="plan-info-col">
            <div class="plan-card-name">{{ card.name }}</div>
            <div class="plan-section-name">{{ sectionName }}</div>
        </div>

        <span
            class="pill plan-time-pill"
            :class="statusClass"
        >
            {{ relativeTime }}
        </span>
    </button>
</template>

<style scoped lang="scss">
    .plan-strip {
        display: grid;
        grid-template-columns: 140px minmax(0, 1fr) auto;
        align-items: center;
        column-gap: 20px;
        row-gap: 10px;
        width: 100%;
        padding: 16px 20px;
        color: var(--ink);
        text-align: left;
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: var(--radius);
        box-shadow: 4px 4px 0 var(--shadow);
        transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
        cursor: pointer;

        &:hover {
            box-shadow: 6px 6px 0 var(--hover-shadow);
            transform: translate(-2px, -2px);
        }
    }

    .plan-date-col {
        min-width: 0;
    }

    .plan-day {
        font-family: var(--display);
        font-size: 0.98rem;
        font-weight: 700;
    }

    .plan-weekday {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.7rem;
    }

    .plan-info-col {
        min-width: 0;
        padding-right: 8px;
    }

    .plan-card-name {
        margin-bottom: 3px;
        font-weight: 700;
        line-height: 1.35;
        overflow-wrap: anywhere;
        word-break: break-word;
    }

    .plan-section-name {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.72rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .plan-time-pill {
        flex-shrink: 0;
        justify-self: end;
        white-space: nowrap;
    }

    @media (max-width: 768px) {
        .plan-strip {
            grid-template-columns: minmax(0, 1fr) auto;
            column-gap: 14px;
            row-gap: 8px;
            padding: 14px 16px;
        }

        .plan-date-col {
            grid-column: 1;
            grid-row: 1;
        }

        .plan-time-pill {
            grid-column: 2;
            grid-row: 1;
            align-self: start;
        }

        .plan-info-col {
            grid-column: 1 / -1;
            grid-row: 2;
            padding-right: 0;
        }
    }
</style>
