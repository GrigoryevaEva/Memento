<script setup lang="ts">
    import { computed, ref, watch } from 'vue';
    import { useRouter } from 'vue-router';

    import { REPETITION_PATH } from '@/app/routing/constants';

    import {
        type Card,
        formatDateOnly,
        formatRelativeTimeRu,
        getCardProgressPercent,
        LAST_LEVEL,
    } from '@/domain';
    import { useCardStore } from '@/stores';

    interface Props {
        card: Card;
        initialExpanded?: boolean;
        isHighlighted?: boolean;
        whenGetUpdateCard: (card: Card, trigger?: HTMLElement | null) => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        initialExpanded: false,
        isHighlighted: false,
    });

    const cardStore = useCardStore();
    const router = useRouter();
    const isExpanded = ref(props.initialExpanded);

    watch(
        () => props.initialExpanded,
        (val) => {
            if (val) {
                isExpanded.value = true;
            }
        }
    );

    const status = computed(() => cardStore.getCardStatus(props.card));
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

    const metaLine = computed(() => {
        const level = props.card.repeatInfo.level;
        const percent = getCardProgressPercent(props.card);
        const created = formatDateOnly(props.card.createdAt);
        return `ЭТАП ${level}/${LAST_LEVEL} · ${percent}% · СОЗДАНА ${created} · ЗАБЫТА ${props.card.forgetCount}×`;
    });

    /**
     * Split card text into streaming chunks (preserving line breaks)
     * for the Copy Stream staggered blur-in/slide-in effect.
     */
    const streamLines = computed(() => {
        const raw = props.card.text ?? '';
        return raw.split('\n').map((line, lineIdx) => ({
            id: lineIdx,
            chunks: line.length ? line.split(/(\s+)/).filter(Boolean) : ['\u00A0'],
        }));
    });

    const toggleExpand = () => {
        isExpanded.value = !isExpanded.value;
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
                        title="Перейти к повторению этой карточки"
                        @click="handleGoToRepetition"
                    >
                        Повторить →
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
            class="stream-collapse"
            :class="{ open: isExpanded }"
            :aria-hidden="!isExpanded"
        >
            <div class="stream-inner">
                <div class="stream-sheet">
                    <div
                        class="stream-rail"
                        aria-hidden="true"
                    />
                    <div class="stream-body">
                        <div
                            v-for="line in streamLines"
                            :key="line.id"
                            class="stream-line"
                        >
                            <span
                                v-for="(chunk, chunkIdx) in line.chunks"
                                :key="`${line.id}-${chunkIdx}`"
                                class="stream-token"
                                :style="{
                                    '--stream-delay': `${Math.min((line.id * 6 + chunkIdx) * 18, 360)}ms`,
                                }"
                                v-text="chunk"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="b-item-foot">
            <span class="b-meta">{{ metaLine }}</span>
            <button
                type="button"
                class="stream-trigger"
                :class="{ open: isExpanded }"
                :aria-expanded="isExpanded"
                @click="toggleExpand"
            >
                <span
                    class="stream-dot"
                    aria-hidden="true"
                />
                <span>{{ isExpanded ? 'Свернуть конспект' : 'Читать конспект' }}</span>
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <path d="M5 12h14" />
                    <path
                        class="arrow-head"
                        d="m13 6 6 6-6 6"
                    />
                </svg>
            </button>
        </div>
    </article>
</template>

<style scoped lang="scss">
    .b-item {
        padding: 20px 22px;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: var(--radius);
        box-shadow: 5px 5px 0 var(--shadow);
        transition: box-shadow 0.22s ease;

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

    .b-item-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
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
        padding: 3px 10px;
        color: var(--ink);
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        background: var(--canvas);
        border: 1.5px solid var(--border);
        border-radius: 6px;
        transition:
            background-color 0.15s ease,
            color 0.15s ease,
            transform 0.14s ease,
            box-shadow 0.14s ease;
        cursor: pointer;

        &:hover {
            color: var(--on-accent-3);
            background: var(--accent-3);
            box-shadow: 2px 2px 0 var(--shadow);
            transform: translate(-1px, -1px);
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

    /* Copy Stream editorial reveal (no boxy border/background) */
    .stream-collapse {
        display: grid;
        grid-template-rows: 0fr;
        margin-bottom: 0;
        opacity: 0;
        transition:
            grid-template-rows 0.38s cubic-bezier(0.22, 1, 0.36, 1),
            opacity 0.28s ease,
            margin-bottom 0.36s ease;

        &.open {
            grid-template-rows: 1fr;
            margin-bottom: 16px;
            opacity: 1;
        }
    }

    .stream-inner {
        overflow: hidden;
    }

    .stream-sheet {
        position: relative;
        display: flex;
        gap: 16px;
        padding: 8px 4px 10px 0;
    }

    .stream-rail {
        flex-shrink: 0;
        width: 3px;
        background: linear-gradient(180deg, var(--accent-3) 0%, var(--accent-2) 100%);
        border-radius: 999px;
        transform: scaleY(0);
        transform-origin: top center;
        transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .stream-collapse.open .stream-rail {
        transform: scaleY(1);
    }

    .stream-body {
        flex: 1;
        min-width: 0;
        max-width: 68ch;
        color: var(--ink);
        font-size: 0.96rem;
        line-height: 1.72;
        overflow-wrap: break-word;
    }

    .stream-line {
        min-height: 1.4em;
    }

    .stream-token {
        display: inline;
        opacity: 0;
        filter: blur(5px);
        transition:
            opacity 0.32s cubic-bezier(0.22, 1, 0.36, 1) var(--stream-delay, 0ms),
            filter 0.36s cubic-bezier(0.22, 1, 0.36, 1) var(--stream-delay, 0ms);
    }

    .stream-collapse.open .stream-token {
        opacity: 1;
        filter: blur(0);
    }

    .b-item-foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding-top: 12px;
        border-top: 1.5px dashed rgb(128 128 128 / 28%);
    }

    .b-meta {
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.71rem;
        font-weight: 700;
    }

    .stream-trigger {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 7px 14px;
        color: var(--ink);
        font-family: var(--mono);
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        background: transparent;
        border: 1.5px solid transparent;
        border-radius: 999px;
        transition:
            background-color 0.2s ease,
            color 0.2s ease,
            border-color 0.2s ease,
            transform 0.16s ease;
        cursor: pointer;

        &:hover {
            background: var(--surface-soft);
            border-color: var(--border);
            transform: translateY(-1px);
        }

        svg {
            transition: transform 0.3s cubic-bezier(0.22, 1.2, 0.36, 1);
        }

        &.open {
            color: var(--on-accent-3);
            background: var(--accent-3);
            border-color: var(--border);

            .stream-dot {
                background: var(--accent-2);
                transform: scale(1.25);
            }

            svg {
                transform: rotate(90deg);
            }
        }
    }

    .stream-dot {
        width: 7px;
        height: 7px;
        background: var(--accent-3);
        border: 1.5px solid var(--border);
        border-radius: 50%;
        transition:
            background-color 0.2s ease,
            transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    @media (max-width: 768px) {
        .card-actions {
            opacity: 1;
        }

        .b-item-foot {
            flex-direction: column-reverse;
            align-items: stretch;
            gap: 10px;
        }

        .stream-trigger {
            align-self: flex-end;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .stream-token {
            filter: none;
            transition: opacity 0.15s ease;
        }
    }
</style>
