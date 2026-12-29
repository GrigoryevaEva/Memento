<script setup lang="ts">
    import { computed } from 'vue';
    import { useRouter } from 'vue-router';

    import { CARDS_PATH } from '@/app/routing/constants';

    import {
        type Card,
        formatDayMonth,
        formatRelativeTimeRu,
        formatWeekDay,
        LAST_LEVEL,
        type SectionColor,
    } from '@/domain';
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
    const section = computed(() => sectionStore.getSectionById(props.card.sectionId));
    const sectionName = computed(() => section.value?.name ?? '');
    const sectionColor = computed<SectionColor>(() => section.value?.color ?? 'blue');
</script>

<template>
    <button
        type="button"
        class="plan-strip"
        @click="handleTransferToCards"
    >
        <div
            class="plan-date-col"
            :class="`sp-${sectionColor}`"
        >
            <div class="plan-day">{{ dayMonth }}</div>
            <div class="plan-weekday">{{ weekDay }}</div>
        </div>

        <div class="plan-body">
            <div class="plan-info-col">
                <div class="plan-card-name">{{ card.name }}</div>
                <div class="plan-meta-row">
                    <span
                        class="plan-section-badge"
                        :class="`sp-${sectionColor}`"
                    >
                        {{ sectionName }}
                    </span>
                    <span class="plan-stage-badge">
                        ЭТАП {{ card.repeatInfo.level }}/{{ LAST_LEVEL }}
                    </span>
                </div>
            </div>

            <span
                class="pill plan-time-pill"
                :class="statusClass"
            >
                {{ relativeTime }}
            </span>
        </div>
    </button>
</template>

<style scoped lang="scss">
    .plan-strip {
        display: grid;
        grid-template-columns: 126px minmax(0, 1fr);
        align-items: stretch;
        width: 100%;
        padding: 0;
        color: var(--ink);
        text-align: left;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: var(--radius);
        box-shadow: 5px 5px 0 var(--shadow);
        overflow: hidden;
        transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
        cursor: pointer;

        &:hover {
            box-shadow: 7px 7px 0 var(--hover-shadow);
            transform: translate(-2px, -2px);
        }
    }

    .plan-date-col {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 2px;
        min-width: 0;
        padding: 14px 14px;
        border-right: 2.5px solid var(--border);
    }

    .plan-day {
        font-family: var(--display);
        font-size: 0.94rem;
        font-weight: 900;
        line-height: 1.15;
    }

    .plan-weekday {
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        opacity: 0.82;
    }

    .plan-body {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        min-width: 0;
        padding: 14px 18px;
    }

    .plan-info-col {
        display: flex;
        flex-direction: column;
        gap: 7px;
        min-width: 0;
    }

    .plan-card-name {
        font-family: var(--display);
        font-size: 0.94rem;
        font-weight: 700;
        line-height: 1.32;
        overflow-wrap: anywhere;
        word-break: break-word;
    }

    .plan-meta-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .plan-section-badge {
        display: inline-flex;
        align-items: center;
        max-width: 240px;
        padding: 2px 9px;
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        border: 1.5px solid var(--border);
        border-radius: 6px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .plan-stage-badge {
        padding: 2px 8px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.66rem;
        font-weight: 700;
        background: var(--canvas);
        border: 1.5px solid rgb(128 128 128 / 32%);
        border-radius: 6px;
    }

    .plan-time-pill {
        flex-shrink: 0;
        white-space: nowrap;
    }

    @media (max-width: 768px) {
        .plan-strip {
            grid-template-columns: 1fr;
        }

        .plan-date-col {
            flex-direction: row;
            align-items: baseline;
            justify-content: space-between;
            padding: 9px 14px;
            border-right: none;
            border-bottom: 2px solid var(--border);
        }

        .plan-body {
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
            padding: 12px 14px;
        }

        .plan-time-pill {
            align-self: flex-start;
        }
    }
</style>
