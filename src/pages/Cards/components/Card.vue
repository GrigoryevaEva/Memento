<script setup lang="ts">
    import { computed, onBeforeUnmount, ref, watch } from 'vue';
    import { useRouter } from 'vue-router';

    import { REPETITION_PATH } from '@/app/routing/constants';

    import {
        type Card,
        formatDateOnly,
        formatRelativeTimeRu,
        getCardProgressPercent,
        LAST_LEVEL,
        type SectionColor,
    } from '@/domain';
    import { useCardStore } from '@/stores';

    interface Props {
        card: Card;
        index?: number;
        sectionColor?: SectionColor;
        initialExpanded?: boolean;
        isHighlighted?: boolean;
        whenGetUpdateCard: (card: Card, trigger?: HTMLElement | null) => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        index: 0,
        sectionColor: 'blue',
        initialExpanded: false,
        isHighlighted: false,
    });

    const cardStore = useCardStore();
    const router = useRouter();
    const isExpanded = ref(props.initialExpanded);
    const typedText = ref(props.initialExpanded ? props.card.text : '');
    const isTyping = ref(false);
    let rafId: number | null = null;

    const stopTyping = () => {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        isTyping.value = false;
    };

    const startTyping = (fullText: string) => {
        stopTyping();

        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (!fullText || prefersReducedMotion || typeof requestAnimationFrame !== 'function') {
            typedText.value = fullText;
            return;
        }

        const chars = Array.from(fullText);
        const totalChars = chars.length;
        // Adaptive duration: crisp for short notes (~240ms), brisk cap for long texts (~850ms)
        const duration = Math.min(850, Math.max(240, totalChars * 14));
        const startTime = performance.now();

        typedText.value = '';
        isTyping.value = true;

        const tick = (now: number) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / duration);
            // Slight ease-out so the tail finishes smoothly
            const eased = 1 - Math.pow(1 - progress, 1.35);
            const nextCount = Math.max(1, Math.round(eased * totalChars));
            typedText.value = chars.slice(0, nextCount).join('');

            if (progress < 1) {
                rafId = requestAnimationFrame(tick);
            } else {
                typedText.value = fullText;
                rafId = null;
                isTyping.value = false;
            }
        };

        rafId = requestAnimationFrame(tick);
    };

    watch(
        () => props.initialExpanded,
        (val) => {
            if (val && !isExpanded.value) {
                isExpanded.value = true;
                startTyping(props.card.text);
            }
        }
    );

    watch(
        () => props.card.text,
        (newText) => {
            if (isExpanded.value) {
                stopTyping();
                typedText.value = newText;
            }
        }
    );

    onBeforeUnmount(() => {
        stopTyping();
    });

    const status = computed(() => cardStore.getCardStatus(props.card));
    const isNewCard = computed(() => props.card.repeatInfo.level === 0);
    const canReviewNow = computed(() => status.value === 'ready' || status.value === 'overdue');

    const statusClass = computed(() => {
        if (status.value === 'overdue') return 'overdue';
        if (status.value === 'ready') return 'ready';
        return 'ok';
    });

    const statusText = computed(() => {
        if (status.value === 'ready') {
            return props.card.repeatInfo.level === 0 ? 'Новая' : 'Готова к повторению';
        }
        if (status.value === 'overdue') return 'Просрочено';
        return formatRelativeTimeRu(props.card.repeatInfo.nextRepeat, cardStore.nowMs);
    });

    const displayNum = computed(() => String(props.index + 1).padStart(2, '0'));
    const progressPercent = computed(() => getCardProgressPercent(props.card));
    const createdDate = computed(() => formatDateOnly(props.card.createdAt));

    const progressTone = computed(() => {
        if (progressPercent.value >= 70) return 'high';
        if (progressPercent.value >= 30) return 'mid';
        return 'low';
    });

    const toggleExpand = () => {
        isExpanded.value = !isExpanded.value;
        if (isExpanded.value) {
            startTyping(props.card.text);
        } else {
            stopTyping();
        }
    };

    const handleEdit = (e: MouseEvent) => {
        const trigger = e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
        props.whenGetUpdateCard(props.card, trigger);
    };

    const handleDelete = () => cardStore.deleteCardWithUndo(props.card.id);

    const handleGoToRepetition = () => {
        void router.push({
            path: REPETITION_PATH,
            query: { cardId: props.card.id },
        });
    };
</script>

<template>
    <article
        class="b-item"
        :class="{ expanded: isExpanded, highlighted: isHighlighted }"
        :data-card-id="card.id"
    >
        <div
            class="b-item-spine"
            :class="`sp-${sectionColor}`"
            aria-hidden="true"
        >
            <span class="spine-num">{{ displayNum }}</span>
            <span class="spine-lvl">L{{ card.repeatInfo.level }}</span>
        </div>

        <div class="b-item-main">
            <div class="b-item-head">
                <div class="b-item-head-left">
                    <div class="b-item-badges-row">
                        <span
                            class="pill status-pill"
                            :class="statusClass"
                        >
                            {{ statusText }}
                        </span>
                        <button
                            v-if="canReviewNow"
                            type="button"
                            class="review-jump-btn"
                            :class="{ 'is-new': isNewCard }"
                            :title="
                                isNewCard
                                    ? 'Перейти к изучению этой карточки'
                                    : 'Перейти к повторению этой карточки'
                            "
                            @click="handleGoToRepetition"
                        >
                            {{ isNewCard ? 'Выучить →' : 'Повторить →' }}
                        </button>
                    </div>
                    <h3 class="b-item-title">{{ card.name }}</h3>
                </div>

                <div class="card-actions">
                    <button
                        type="button"
                        class="icon-act"
                        title="Редактировать карточку"
                        aria-label="Редактировать"
                        @click="handleEdit"
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.3"
                            aria-hidden="true"
                        >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        class="icon-act del"
                        title="Удалить карточку"
                        aria-label="Удалить"
                        @click="handleDelete"
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.3"
                            aria-hidden="true"
                        >
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6M14 11v6" />
                        </svg>
                    </button>
                </div>
            </div>

            <div
                class="type-collapse"
                :class="{ open: isExpanded }"
                :aria-hidden="!isExpanded"
            >
                <div class="type-inner">
                    <div class="type-body">
                        <span>{{ typedText }}</span>
                        <span
                            v-if="isTyping"
                            class="type-cursor"
                            aria-hidden="true"
                        />
                    </div>
                </div>
            </div>

            <div class="b-item-foot">
                <div class="b-progress-row">
                    <div class="stage-track">
                        <div
                            class="stage-fill"
                            :class="progressTone"
                            :style="{ width: `${Math.max(4, progressPercent)}%` }"
                        />
                    </div>
                    <span class="stage-pct">{{ progressPercent }}%</span>
                </div>

                <div class="b-foot-bar">
                    <div class="b-meta-chips">
                        <span class="meta-chip stage-chip">
                            ЭТАП {{ card.repeatInfo.level }}/{{ LAST_LEVEL }}
                        </span>
                        <span class="meta-chip">СОЗДАНА {{ createdDate }}</span>
                        <span
                            class="meta-chip"
                            :class="{ 'forget-warn': card.forgetCount > 0 }"
                        >
                            ЗАБЫТА {{ card.forgetCount }}×
                        </span>
                    </div>

                    <button
                        type="button"
                        class="reveal-toggle-btn"
                        :class="{ open: isExpanded }"
                        :aria-expanded="isExpanded"
                        @click="toggleExpand"
                    >
                        <span>{{ isExpanded ? 'Свернуть' : 'Раскрыть' }}</span>
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    </article>
</template>

<style scoped lang="scss">
    .b-item {
        display: grid;
        grid-template-columns: 48px 1fr;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: var(--radius);
        box-shadow: 5px 5px 0 var(--shadow);
        overflow: hidden;
        transition:
            box-shadow 0.22s ease,
            transform 0.16s ease;

        &:hover {
            box-shadow: 7px 7px 0 var(--hover-shadow);
            transform: translate(-1px, -2px);
        }

        &.expanded {
            box-shadow: 7px 7px 0 var(--shadow);
        }

        &.highlighted {
            border-color: var(--accent-2);
            box-shadow:
                0 0 0 3px var(--accent-3),
                7px 7px 0 var(--shadow);
        }
    }

    .b-item-spine {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 14px 4px;
        border-right: 2.5px solid var(--border);
        user-select: none;
    }

    .spine-num {
        font-family: var(--display);
        font-size: 0.94rem;
        font-weight: 900;
    }

    .spine-lvl {
        padding: 2px 5px;
        font-family: var(--mono);
        font-size: 0.64rem;
        font-weight: 700;
        background: rgb(0 0 0 / 16%);
        border-radius: 5px;
    }

    .b-item-main {
        min-width: 0;
        padding: 18px 20px;
    }

    .b-item-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
        margin-bottom: 12px;
    }

    .b-item-head-left {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
    }

    .b-item-badges-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .status-pill {
        align-self: flex-start;
    }

    .review-jump-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 6px 13px;
        color: var(--on-accent-3);
        font-family: var(--ui);
        font-size: 0.82rem;
        font-weight: 600;
        letter-spacing: 0.01em;
        line-height: 1.2;
        text-transform: uppercase;
        white-space: nowrap;
        background: var(--accent-3);
        border: 2px solid var(--border);
        border-radius: 8px;
        box-shadow: 2px 2px 0 var(--shadow);
        transition:
            transform 0.14s ease,
            box-shadow 0.14s ease;
        cursor: pointer;

        &.is-new {
            color: var(--sp-yellow-ink);
            background: var(--sp-yellow);
        }

        &:hover {
            box-shadow: 3px 3px 0 var(--shadow);
            transform: translate(-1px, -1px);
        }

        &:active {
            box-shadow: 1px 1px 0 var(--shadow);
            transform: translate(1px, 1px);
        }
    }

    .b-item-title {
        font-family: var(--display);
        font-size: 1.04rem;
        font-weight: 700;
        line-height: 1.32;
        overflow-wrap: break-word;
    }

    .card-actions {
        display: flex;
        flex-shrink: 0;
        gap: 6px;
        opacity: 0;
        transition: opacity 0.18s ease;
    }

    .b-item:hover .card-actions,
    .b-item:focus-within .card-actions {
        opacity: 1;
    }

    /* Typewriter reveal */
    .type-collapse {
        display: grid;
        grid-template-rows: 0fr;
        margin-bottom: 0;
        opacity: 0;
        transition:
            grid-template-rows 0.34s cubic-bezier(0.22, 1, 0.36, 1),
            opacity 0.24s ease,
            margin-bottom 0.32s ease;

        &.open {
            grid-template-rows: 1fr;
            margin-bottom: 14px;
            opacity: 1;
        }
    }

    .type-inner {
        overflow: hidden;
    }

    .type-body {
        max-width: 68ch;
        padding: 6px 2px 8px;
        color: var(--ink);
        font-size: 0.96rem;
        line-height: 1.72;
        white-space: pre-wrap;
        overflow-wrap: break-word;
    }

    .type-cursor {
        display: inline-block;
        width: 2px;
        height: 1.05em;
        margin-left: 2px;
        vertical-align: -0.14em;
        background: var(--accent-2);
        animation: cursor-blink 0.65s steps(1) infinite;
    }

    @keyframes cursor-blink {
        0%,
        50% {
            opacity: 1;
        }

        51%,
        100% {
            opacity: 0;
        }
    }

    .b-item-foot {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding-top: 12px;
        border-top: 1.5px dashed rgb(128 128 128 / 28%);
    }

    .b-progress-row {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .stage-track {
        flex: 1;
        height: 7px;
        background: var(--canvas);
        border: 1.5px solid var(--border);
        border-radius: 999px;
        overflow: hidden;
    }

    .stage-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);

        &.low {
            background: var(--sp-yellow);
        }

        &.mid {
            background: var(--sp-blue);
        }

        &.high {
            background: var(--ok);
        }
    }

    .stage-pct {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        min-width: 32px;
        text-align: right;
    }

    .b-foot-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
    }

    .b-meta-chips {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .meta-chip {
        padding: 3px 8px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.66rem;
        font-weight: 700;
        background: var(--canvas);
        border: 1.5px solid rgb(128 128 128 / 30%);
        border-radius: 6px;

        &.stage-chip {
            color: var(--sp-blue-ink);
            background: var(--sp-blue);
            border-color: var(--border);
        }

        &.forget-warn {
            color: var(--on-accent-2);
            background: var(--accent-2);
            border-color: var(--border);
        }
    }

    .reveal-toggle-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 6px 14px;
        color: var(--ink);
        font-family: var(--ui);
        font-size: 0.78rem;
        font-weight: 600;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        background: var(--canvas);
        border: 1.5px solid var(--border);
        border-radius: 999px;
        transition:
            background-color 0.16s ease,
            color 0.16s ease,
            transform 0.14s ease;
        cursor: pointer;

        &:hover {
            color: var(--on-accent-3);
            background: var(--accent-3);
            transform: translateY(-1px);
        }

        svg {
            transition: transform 0.28s cubic-bezier(0.22, 1.2, 0.36, 1);
        }

        &.open svg {
            transform: rotate(180deg);
        }
    }

    @media (max-width: 768px) {
        .b-item {
            grid-template-columns: 36px 1fr;
        }

        .b-item-main {
            padding: 14px 14px;
        }

        .spine-num {
            font-size: 0.8rem;
        }

        .card-actions {
            opacity: 1;
        }
    }
</style>
