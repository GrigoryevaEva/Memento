<script setup lang="ts">
    import { computed } from 'vue';
    import { useRouter } from 'vue-router';

    import { CARDS_PATH } from '@/app/routing/constants';

    import {
        type Card,
        formatDayMonth,
        formatRelativeTimeRu,
        formatWeekDay,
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
    const dayMonthParts = computed(() => {
        const formatted = formatDayMonth(props.card.repeatInfo.nextRepeat);
        const [day = '', ...rest] = formatted.split(/\s+/);
        return { day, month: rest.join(' ') };
    });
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
            <div class="plan-day">
                <span class="plan-day-num">{{ dayMonthParts.day }}</span>
                <span
                    v-if="dayMonthParts.month"
                    class="plan-day-month"
                >
                    {{ dayMonthParts.month }}
                </span>
            </div>
            <div class="plan-weekday">{{ weekDay }}</div>
        </div>

        <div class="plan-body">
            <div class="plan-top-meta">
                <span
                    class="pill plan-time-pill"
                    :class="statusClass"
                >
                    {{ relativeTime }}
                </span>
            </div>

            <div class="plan-card-name">{{ card.name }}</div>
        </div>

        <div
            class="plan-section-bar"
            :class="`sp-${sectionColor}`"
        >
            <span class="plan-section-name">{{ sectionName }}</span>
        </div>
    </button>
</template>

<style scoped lang="scss">
    .plan-strip {
        display: grid;
        grid-template-columns: 108px minmax(0, 1fr);
        grid-template-rows: 1fr auto;
        align-items: stretch;
        width: 100%;
        min-height: 136px;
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

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: 7px 7px 0 var(--hover-shadow);
                transform: translate(-2px, -2px);
            }
        }
    }

    .plan-date-col {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        min-width: 0;
        padding: 10px;
        text-align: center;
        border-right: 2.5px dashed var(--border);
    }

    .plan-day {
        display: flex;
        flex-direction: column;
        align-items: center;
        font-family: var(--display);
        font-weight: 900;
        line-height: 1.15;
    }

    .plan-day-num {
        font-size: 1.32rem;
        line-height: 1.02;
    }

    .plan-day-month {
        font-size: 0.78rem;
        overflow-wrap: anywhere;
    }

    .plan-weekday {
        font-family: var(--mono);
        font-size: 0.62rem;
        font-weight: 700;
        text-transform: uppercase;
        opacity: 0.82;
        white-space: nowrap;
    }

    .plan-body {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
        padding: 10px 14px 10px;
    }

    .plan-top-meta {
        display: flex;
        align-items: center;
        justify-content: flex-start;
    }

    .plan-card-name {
        display: -webkit-box;
        flex: 1 1 auto;
        font-family: var(--display);
        font-size: 0.92rem;
        font-weight: 700;
        line-height: 1.32;
        overflow: hidden;
        text-overflow: ellipsis;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow-wrap: anywhere;
        word-break: break-word;
    }

    .plan-section-bar {
        position: relative;
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        min-width: 0;
        padding: 8px 14px 6px;

        &::before {
            position: absolute;
            top: 0;
            right: 0;
            left: 0;
            height: 3px;
            content: '';
            background: repeating-linear-gradient(
                90deg,
                var(--surface) 0 11px,
                transparent 11px 19px
            );
        }
    }

    .plan-section-name {
        font-family: var(--ui);
        font-size: 0.8rem;
        font-weight: 700;
        line-height: 1.25;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .plan-time-pill {
        flex-shrink: 0;
        padding: 4px 10px;
        font-size: 0.74rem;
        white-space: nowrap;
    }

    @media (max-width: 640px) {
        .plan-strip {
            grid-template-columns: 1fr;
            grid-template-rows: auto 1fr auto;
            min-height: 0;
        }

        .plan-date-col {
            flex-direction: row;
            align-items: baseline;
            justify-content: space-between;
            padding: 9px 14px;
            text-align: left;
            border-right: none;
            border-bottom: 2px dashed var(--border);
        }

        .plan-day {
            flex-direction: row;
            align-items: baseline;
            gap: 5px;
        }

        .plan-day-num,
        .plan-day-month {
            font-size: 0.92rem;
        }

        .plan-body {
            padding: 10px 14px 12px;
        }

        .plan-card-name {
            -webkit-line-clamp: 4;
        }
    }
</style>
