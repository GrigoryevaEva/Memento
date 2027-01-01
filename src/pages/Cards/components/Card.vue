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
    import { useCardStore, useSectionStore } from '@/stores';

    interface Props {
        card: Card;
        index?: number;
        sectionColor?: SectionColor;
        expanded?: boolean;
        initialExpanded?: boolean;
        isHighlighted?: boolean;
        whenGetUpdateCard: (card: Card, trigger?: HTMLElement | null) => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        index: 0,
        sectionColor: 'blue',
        expanded: undefined,
        initialExpanded: false,
        isHighlighted: false,
    });

    const emit = defineEmits<{
        'toggle-expand': [];
    }>();

    const cardStore = useCardStore();
    const sectionStore = useSectionStore();
    const router = useRouter();
    const localExpanded = ref(props.initialExpanded);
    const isExpanded = computed(() =>
        props.expanded !== undefined ? props.expanded : localExpanded.value
    );
    const typedText = ref(isExpanded.value ? props.card.text : '');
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
            if (props.expanded === undefined && val && !localExpanded.value) {
                localExpanded.value = true;
            }
        }
    );

    watch(isExpanded, (val, oldVal) => {
        if (val && !oldVal) {
            startTyping(props.card.text);
        } else if (!val && oldVal) {
            stopTyping();
        }
    });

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
    const isCardHidden = computed(() => Boolean(props.card.isHiddenFromReview));
    const isSectionHidden = computed(() => sectionStore.isSectionHidden(props.card.sectionId));
    const isHiddenFromReview = computed(() => isCardHidden.value || isSectionHidden.value);
    const isNewCard = computed(() => props.card.repeatInfo.level === 0);
    const canReviewNow = computed(
        () => !isHiddenFromReview.value && (status.value === 'ready' || status.value === 'overdue')
    );

    const statusClass = computed(() => {
        if (isHiddenFromReview.value) return 'muted-pill';
        if (status.value === 'overdue') return 'overdue';
        if (status.value === 'ready') return 'ready';
        return 'ok';
    });

    const statusText = computed(() => {
        if (isCardHidden.value) return 'Скрыта от повторения';
        if (isSectionHidden.value) return 'Раздел скрыт';
        if (status.value === 'ready') {
            return props.card.repeatInfo.level === 0 ? 'Новая' : 'Готова к повторению';
        }
        if (status.value === 'overdue') return 'Просрочено';
        return formatRelativeTimeRu(props.card.repeatInfo.nextRepeat, cardStore.nowMs);
    });

    const ROMAN_LEVELS = [
        '0',
        'I',
        'II',
        'III',
        'IV',
        'V',
        'VI',
        'VII',
        'VIII',
        'IX',
        'X',
        'XI',
        'XII',
    ] as const;

    const displayNum = computed(() => String(props.index + 1).padStart(2, '0'));
    const romanLevel = computed(
        () => ROMAN_LEVELS[props.card.repeatInfo.level] ?? String(props.card.repeatInfo.level)
    );
    const progressPercent = computed(() => getCardProgressPercent(props.card));

    const metaLine = computed(() => {
        const created = formatDateOnly(props.card.createdAt);
        return `СОЗДАНА ${created} · ЗАБЫТА ${props.card.forgetCount}×`;
    });

    const toggleExpand = () => {
        if (props.expanded !== undefined) {
            emit('toggle-expand');
            return;
        }
        localExpanded.value = !localExpanded.value;
    };

    const handleEdit = (e: MouseEvent) => {
        const trigger = e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
        props.whenGetUpdateCard(props.card, trigger);
    };

    const handleToggleHidden = () => {
        void cardStore.toggleCardHidden(props.card.id);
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
        :class="{
            expanded: isExpanded,
            highlighted: isHighlighted,
            'is-hidden-review': isHiddenFromReview,
        }"
        :data-card-id="card.id"
    >
        <div
            class="b-item-spine"
            :class="`sp-${sectionColor}`"
        >
            <span
                class="spine-num"
                aria-hidden="true"
            >
                {{ displayNum }}
            </span>
            <div
                class="spine-bottom"
                :title="`Этап ${card.repeatInfo.level} из ${LAST_LEVEL} · ${progressPercent}%`"
            >
                <span class="spine-pct">{{ progressPercent }}%</span>
                <span class="spine-lvl">{{ romanLevel }}</span>
            </div>
        </div>

        <div class="b-item-main">
            <div class="b-item-head">
                <div class="b-item-top-row">
                    <span
                        class="pill status-pill"
                        :class="statusClass"
                    >
                        {{ statusText }}
                    </span>

                    <div class="card-actions">
                        <button
                            type="button"
                            class="icon-act"
                            :class="{ active: isCardHidden }"
                            :title="
                                isCardHidden
                                    ? 'Вернуть карточку в повторение'
                                    : 'Скрыть карточку от повторения'
                            "
                            :aria-label="
                                isCardHidden
                                    ? 'Вернуть карточку в повторение'
                                    : 'Скрыть карточку от повторения'
                            "
                            :aria-pressed="isCardHidden"
                            @click="handleToggleHidden"
                        >
                            <svg
                                v-if="isCardHidden"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2.3"
                                aria-hidden="true"
                            >
                                <path
                                    d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"
                                />
                                <path
                                    d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"
                                />
                                <line
                                    x1="1"
                                    y1="1"
                                    x2="23"
                                    y2="23"
                                />
                            </svg>
                            <svg
                                v-else
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2.3"
                                aria-hidden="true"
                            >
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                <circle
                                    cx="12"
                                    cy="12"
                                    r="3"
                                />
                            </svg>
                        </button>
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

                <h3 class="b-item-title">{{ card.name }}</h3>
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
                <div class="reveal-center">
                    <button
                        type="button"
                        class="reveal-toggle-btn"
                        :class="[`sp-${sectionColor}`, { open: isExpanded }]"
                        :aria-expanded="isExpanded"
                        :aria-label="isExpanded ? 'Свернуть текст' : 'Раскрыть текст'"
                        :title="isExpanded ? 'Свернуть' : 'Раскрыть'"
                        @click="toggleExpand"
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                    </button>
                </div>

                <div class="b-foot-bottom">
                    <span class="b-meta">{{ metaLine }}</span>
                    <button
                        v-if="canReviewNow"
                        type="button"
                        class="review-jump-btn"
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
        scroll-margin-top: 96px;
        overflow: hidden;
        transition:
            box-shadow 0.22s ease,
            transform 0.16s ease;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: 7px 7px 0 var(--hover-shadow);
                transform: translate(-1px, -2px);
            }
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

        &.is-hidden-review {
            opacity: 0.72;
            border-style: dashed;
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

    .spine-bottom {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
        width: max-content;
        max-width: 100%;
    }

    .spine-pct,
    .spine-lvl {
        padding: 3px 6px;
        font-family: var(--mono);
        font-size: 0.64rem;
        font-weight: 700;
        line-height: 1.15;
        text-align: center;
        background: color-mix(in srgb, var(--sp-ink, currentColor) 16%, transparent);
        border-radius: 5px;
    }

    .b-item-main {
        min-width: 0;
        padding: 18px 20px;
    }

    .b-item-head {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 12px;
    }

    .b-item-top-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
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

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: 3px 3px 0 var(--shadow);
                transform: translate(-1px, -1px);
            }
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

    .icon-act.active {
        color: var(--on-accent-3);
        background: var(--accent-3);
    }

    .muted-pill {
        color: var(--muted);
        border-style: dashed;
    }

    .b-item:focus-within .card-actions {
        opacity: 1;
    }

    @media (hover: hover) and (pointer: fine) {
        .b-item:hover .card-actions {
            opacity: 1;
        }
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
        align-items: center;
        gap: 10px;
        padding-top: 12px;
        border-top: 1.5px dashed rgb(128 128 128 / 28%);
    }

    .reveal-center {
        display: flex;
        justify-content: center;
        width: 100%;
    }

    .reveal-toggle-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        padding: 0;
        border: 2px solid var(--border);
        border-radius: 50%;
        box-shadow: 2px 2px 0 var(--shadow);
        transition:
            transform 0.14s ease,
            box-shadow 0.14s ease,
            opacity 0.14s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: 3px 3px 0 var(--shadow);
                transform: translate(-1px, -1px);
            }
        }

        &:active {
            box-shadow: 1px 1px 0 var(--shadow);
            transform: translate(1px, 1px);
        }

        svg {
            transition: transform 0.28s cubic-bezier(0.22, 1.2, 0.36, 1);
        }

        &.open svg {
            transform: rotate(180deg);
        }
    }

    .b-foot-bottom {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        min-height: 32px;
    }

    .b-meta {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.71rem;
        font-weight: 700;
    }

    @media (max-width: 768px) {
        .b-item {
            grid-template-columns: 44px 1fr;
        }

        .b-item-spine {
            padding: 12px 3px;
        }

        .b-item-main {
            padding: 14px;
        }

        .spine-num {
            font-size: 0.82rem;
        }

        .spine-pct,
        .spine-lvl {
            padding: 2px 4px;
            font-size: 0.58rem;
        }

        .card-actions {
            opacity: 1;
        }
    }
</style>
