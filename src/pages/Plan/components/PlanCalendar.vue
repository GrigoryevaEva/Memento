<script setup lang="ts">
    import { computed } from 'vue';

    import type { Card } from '@/domain';
    import { useCardStore } from '@/stores';

    interface Props {
        cards: Card[];
        selectedDateKey?: string | null;
    }

    const props = withDefaults(defineProps<Props>(), {
        selectedDateKey: null,
    });

    const emit = defineEmits<{
        selectDate: [dateKey: string | null];
    }>();

    const cardStore = useCardStore();

    const MONTH_SHORT = [
        'Янв',
        'Фев',
        'Мар',
        'Апр',
        'Май',
        'Июн',
        'Июл',
        'Авг',
        'Сен',
        'Окт',
        'Ноя',
        'Дек',
    ];

    const toDateKey = (ms: number): string => {
        const d = new Date(ms);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };

    const formatReadableDate = (d: Date): string =>
        d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

    const startOfDay = (ms: number): Date => {
        const d = new Date(ms);
        d.setHours(0, 0, 0, 0);
        return d;
    };

    interface DayCell {
        key: string;
        date: Date;
        label: string;
        scheduledCount: number;
        overdueCount: number;
        totalCount: number;
        isToday: boolean;
        levelClass: string;
    }

    const calendarData = computed(() => {
        const nowMs = cardStore.nowMs;
        const today = startOfDay(nowMs);
        const todayKey = toDateKey(today.getTime());

        // Start 3 full weeks before the Monday of current week, total 36 weeks
        const mondayOffset = (today.getDay() + 6) % 7; // Mon=0 .. Sun=6
        const currentWeekMonday = new Date(today);
        currentWeekMonday.setDate(today.getDate() - mondayOffset);

        const startDate = new Date(currentWeekMonday);
        startDate.setDate(currentWeekMonday.getDate() - 21);
        const startMs = startDate.getTime();

        const dayMap = new Map<string, { scheduled: number; overdue: number }>();
        let earlierOverdueCount = 0;
        let totalOverdue = 0;
        let totalScheduled = 0;
        let todayCount = 0;

        for (const card of props.cards) {
            const status = cardStore.getCardStatus(card);
            const isOverdue = status === 'overdue';
            if (isOverdue) {
                totalOverdue += 1;
            } else {
                totalScheduled += 1;
            }

            const targetMs = card.repeatInfo.nextRepeat;
            if (toDateKey(targetMs) === todayKey) {
                todayCount += 1;
            }
            if (targetMs < startMs) {
                if (isOverdue) {
                    earlierOverdueCount += 1;
                }
                continue;
            }

            const key = toDateKey(targetMs);
            const entry = dayMap.get(key) ?? { scheduled: 0, overdue: 0 };
            if (isOverdue) {
                entry.overdue += 1;
            } else {
                entry.scheduled += 1;
            }
            dayMap.set(key, entry);
        }

        const totalWeeks = 36;
        const weeks: DayCell[][] = [];
        const monthHeaders: { label: string; colIndex: number }[] = [];
        let lastMonth = -1;

        for (let w = 0; w < totalWeeks; w++) {
            const week: DayCell[] = [];
            for (let d = 0; d < 7; d++) {
                const cellDate = new Date(startDate);
                cellDate.setDate(startDate.getDate() + w * 7 + d);
                const key = toDateKey(cellDate.getTime());
                const counts = dayMap.get(key) ?? { scheduled: 0, overdue: 0 };
                const total = counts.scheduled + counts.overdue;

                if (d === 0 && cellDate.getMonth() !== lastMonth) {
                    lastMonth = cellDate.getMonth();
                    monthHeaders.push({ label: MONTH_SHORT[lastMonth]!, colIndex: w });
                }

                let levelClass = 'lvl-0';
                if (counts.overdue > 0) {
                    levelClass = counts.overdue >= 3 ? 'lvl-overdue-hi' : 'lvl-overdue';
                } else if (counts.scheduled >= 4) {
                    levelClass = 'lvl-3';
                } else if (counts.scheduled >= 2) {
                    levelClass = 'lvl-2';
                } else if (counts.scheduled === 1) {
                    levelClass = 'lvl-1';
                }

                const readable = formatReadableDate(cellDate);
                let tooltip = `${readable}: нет повторений`;
                if (counts.overdue > 0 && counts.scheduled > 0) {
                    tooltip = `${readable}: просрочено ${counts.overdue}, по плану ${counts.scheduled}`;
                } else if (counts.overdue > 0) {
                    tooltip = `${readable}: просрочено ${counts.overdue}`;
                } else if (counts.scheduled > 0) {
                    tooltip = `${readable}: запланировано ${counts.scheduled}`;
                }

                week.push({
                    key,
                    date: cellDate,
                    label: tooltip,
                    scheduledCount: counts.scheduled,
                    overdueCount: counts.overdue,
                    totalCount: total,
                    isToday: key === todayKey,
                    levelClass,
                });
            }
            weeks.push(week);
        }

        return {
            weeks,
            monthHeaders,
            earlierOverdueCount,
            totalOverdue,
            totalScheduled,
            todayCount,
        };
    });

    const handleCellClick = (cell: DayCell) => {
        if (cell.totalCount === 0) return;
        if (props.selectedDateKey === cell.key) {
            emit('selectDate', null);
        } else {
            emit('selectDate', cell.key);
        }
    };
</script>

<template>
    <section
        class="plan-calendar"
        aria-label="Календарь повторений"
    >
        <div class="cal-head">
            <div class="cal-title-group">
                <span class="cal-title">КАЛЕНДАРЬ ПОВТОРЕНИЙ</span>
                <div class="cal-kpi-row">
                    <span class="pill ok cal-kpi">
                        По плану: {{ calendarData.totalScheduled }}
                    </span>
                    <span
                        v-if="calendarData.todayCount > 0"
                        class="pill warn cal-kpi"
                    >
                        Сегодня: {{ calendarData.todayCount }}
                    </span>
                    <span
                        v-if="calendarData.totalOverdue > 0"
                        class="pill overdue cal-kpi"
                    >
                        Просрочено: {{ calendarData.totalOverdue }}
                    </span>
                </div>
            </div>

            <div class="cal-badges">
                <span
                    v-if="calendarData.earlierOverdueCount > 0"
                    class="pill overdue cal-kpi"
                >
                    Просрочено ранее: {{ calendarData.earlierOverdueCount }}
                </span>
                <button
                    v-if="selectedDateKey"
                    type="button"
                    class="btn-outline clear-filter-btn"
                    @click="emit('selectDate', null)"
                >
                    Сбросить дату ✕
                </button>
            </div>
        </div>

        <div class="cal-surface-body">
            <div class="cal-scroll">
                <div class="cal-grid-wrap">
                    <div class="cal-months">
                        <span class="cal-day-spacer" />
                        <div class="cal-months-track">
                            <span
                                v-for="m in calendarData.monthHeaders"
                                :key="`${m.label}-${m.colIndex}`"
                                class="cal-month-label"
                                :style="{ gridColumnStart: m.colIndex + 1 }"
                            >
                                {{ m.label }}
                            </span>
                        </div>
                    </div>

                    <div class="cal-body">
                        <div
                            class="cal-weekdays"
                            aria-hidden="true"
                        >
                            <span>Пн</span>
                            <span />
                            <span>Ср</span>
                            <span />
                            <span>Пт</span>
                            <span />
                            <span>Вс</span>
                        </div>

                        <div class="cal-weeks">
                            <div
                                v-for="(week, wIdx) in calendarData.weeks"
                                :key="wIdx"
                                class="cal-week-col"
                            >
                                <button
                                    v-for="cell in week"
                                    :key="cell.key"
                                    type="button"
                                    class="cal-cell"
                                    :class="[
                                        cell.levelClass,
                                        {
                                            today: cell.isToday,
                                            selected: selectedDateKey === cell.key,
                                            interactive: cell.totalCount > 0,
                                        },
                                    ]"
                                    :title="cell.label"
                                    :aria-label="cell.label"
                                    @click="handleCellClick(cell)"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="cal-legend">
                <span class="legend-label">Меньше</span>
                <span
                    class="cal-cell lvl-0"
                    aria-hidden="true"
                />
                <span
                    class="cal-cell lvl-1"
                    aria-hidden="true"
                />
                <span
                    class="cal-cell lvl-2"
                    aria-hidden="true"
                />
                <span
                    class="cal-cell lvl-3"
                    aria-hidden="true"
                />
                <span class="legend-label">Больше</span>
                <span class="legend-sep">·</span>
                <span
                    class="cal-cell lvl-overdue"
                    aria-hidden="true"
                />
                <span class="legend-label">Просрочено</span>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
    .plan-calendar {
        --cell-size: 16px;
        --cell-gap: 5px;

        margin-bottom: 22px;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: 16px;
        box-shadow: 6px 6px 0 var(--shadow);
        overflow: hidden;
    }

    .cal-head {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 18px 18px 14px;
        color: var(--on-accent-1);
        background: var(--accent-1);
        border-bottom: 2.5px solid var(--border);

        &::before {
            position: absolute;
            top: 0;
            right: 0;
            left: 0;
            height: 5px;
            content: '';
            background: repeating-linear-gradient(
                90deg,
                var(--ok) 0 36px,
                transparent 36px 48px,
                var(--sp-yellow) 48px 84px,
                transparent 84px 96px,
                var(--accent-3) 96px 132px,
                transparent 132px 144px,
                var(--accent-2) 144px 180px,
                transparent 180px 192px
            );
        }
    }

    .cal-title-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
    }

    .cal-title {
        font-family: var(--display);
        font-size: 0.86rem;
        font-weight: 900;
        letter-spacing: 0.03em;
    }

    .cal-kpi-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .cal-kpi {
        padding: 4px 10px;
        font-size: 0.72rem;
    }

    .cal-surface-body {
        padding: 14px 16px;
    }

    .cal-badges {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .clear-filter-btn {
        padding: 4px 10px;
        color: var(--on-accent-3);
        font-size: 0.68rem;
        background: var(--accent-3);

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background: var(--accent-3);
                opacity: 0.9;
            }
        }
    }

    .cal-scroll {
        display: flex;
        justify-content: center;
        width: 100%;
        overflow-x: auto;
        padding: 2px 0 4px;
    }

    .cal-grid-wrap {
        display: inline-flex;
        flex-direction: column;
        gap: 5px;
        width: max-content;
    }

    .cal-months {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .cal-day-spacer {
        flex-shrink: 0;
        width: 20px;
    }

    .cal-months-track {
        display: grid;
        grid-template-columns: repeat(36, var(--cell-size));
        gap: var(--cell-gap);
    }

    .cal-month-label {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.62rem;
        font-weight: 700;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .cal-body {
        display: flex;
        gap: 6px;
    }

    .cal-weekdays {
        display: grid;
        grid-template-rows: repeat(7, var(--cell-size));
        gap: var(--cell-gap);
        flex-shrink: 0;
        width: 20px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.6rem;
        font-weight: 700;
        line-height: var(--cell-size);
    }

    .cal-weeks {
        display: grid;
        grid-template-columns: repeat(36, var(--cell-size));
        gap: var(--cell-gap);
    }

    .cal-week-col {
        display: grid;
        grid-template-rows: repeat(7, var(--cell-size));
        gap: var(--cell-gap);
    }

    .cal-cell {
        width: var(--cell-size);
        height: var(--cell-size);
        aspect-ratio: 1 / 1;
        padding: 0;
        background: var(--canvas);
        border: 1.5px solid var(--border);
        border-radius: 3px;
        transition:
            transform 0.14s ease,
            box-shadow 0.14s ease;
        cursor: default;

        &.interactive {
            cursor: pointer;

            @media (hover: hover) and (pointer: fine) {
                &:hover {
                    z-index: 2;
                    box-shadow: 2px 2px 0 var(--shadow);
                    transform: scale(1.22);
                }
            }
        }

        &.lvl-0 {
            background: var(--canvas);
            opacity: 0.72;
        }

        &.lvl-1 {
            background: color-mix(in srgb, var(--ok) 45%, var(--canvas));
        }

        &.lvl-2 {
            background: var(--ok);
        }

        &.lvl-3 {
            background: var(--accent-3);
        }

        &.lvl-overdue {
            background: color-mix(in srgb, var(--accent-2) 78%, var(--surface));
        }

        &.lvl-overdue-hi {
            background: var(--accent-2);
        }

        &.today {
            outline: 2px solid var(--ink);
            outline-offset: 1px;
        }

        &.selected {
            box-shadow:
                0 0 0 2px var(--surface),
                0 0 0 4px var(--accent-2);
        }
    }

    .cal-legend {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 5px;
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1.5px dashed rgb(128 128 128 / 26%);

        .cal-cell {
            width: 11px;
            height: 11px;
            pointer-events: none;
        }
    }

    @media (max-width: 1024px) {
        .plan-calendar {
            --cell-size: 13px;
            --cell-gap: 4px;
        }
    }

    @media (max-width: 768px) {
        .plan-calendar {
            --cell-size: 12px;
            --cell-gap: 4px;
        }

        .cal-scroll {
            justify-content: flex-start;
        }
    }

    .legend-label,
    .legend-sep {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.67rem;
        font-weight: 700;
    }
</style>
