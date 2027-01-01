<script setup lang="ts">
    import { computed, ref } from 'vue';
    import { useRouter } from 'vue-router';

    import { CARDS_PATH } from '@/app/routing/constants';

    import { playDustDelete } from '@/shared/ui/utils/dustDelete';

    import type { Section } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    interface Props {
        section: Section;
        index: number;
        isDragging?: boolean;
        isDragOver?: boolean;
        whenGetUpdateSection: (section: Section, trigger?: HTMLElement | null) => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        isDragging: false,
        isDragOver: false,
    });

    const emit = defineEmits<{
        dragStart: [index: number, event: DragEvent];
        dragEnd: [];
        dragOver: [index: number, event: DragEvent];
        dragLeave: [index: number];
        dropCard: [index: number, event: DragEvent];
    }>();

    const sectionStore = useSectionStore();
    const cardStore = useCardStore();
    const router = useRouter();

    const cardRef = ref<HTMLElement | null>(null);
    const spineRef = ref<HTMLElement | null>(null);
    const isDeleting = ref(false);

    const stats = computed(() => cardStore.getSectionStats(props.section.id));
    const displayNum = computed(() => String(props.index + 1).padStart(2, '0'));

    const handleTransferToCards = () => {
        if (isDeleting.value) return;
        void router.push(CARDS_PATH(props.section.id));
    };

    const handleUpdate = (e: MouseEvent) => {
        const trigger = e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
        props.whenGetUpdateSection(props.section, trigger);
    };

    const handleToggleHidden = () => {
        void sectionStore.toggleSectionHidden(props.section.id);
    };

    const handleDelete = () => {
        if (isDeleting.value) return;
        isDeleting.value = true;
        const accentColor =
            spineRef.value && typeof getComputedStyle === 'function'
                ? getComputedStyle(spineRef.value).backgroundColor
                : '#e83828';

        playDustDelete(cardRef.value, accentColor, () => {
            sectionStore.deleteSectionWithUndo(props.section.id);
        });
    };
</script>

<template>
    <article
        ref="cardRef"
        class="bau-card"
        :class="{
            dragging: isDragging,
            'drag-over': isDragOver,
            'is-hidden-review': section.isHiddenFromReview,
        }"
        draggable="true"
        @click="handleTransferToCards"
        @dragstart="emit('dragStart', index, $event)"
        @dragend="emit('dragEnd')"
        @dragover.prevent="emit('dragOver', index, $event)"
        @dragleave="emit('dragLeave', index)"
        @drop.prevent="emit('dropCard', index, $event)"
    >
        <div
            ref="spineRef"
            class="bau-spine"
            :class="`sp-${section.color}`"
            title="Потяните, чтобы изменить порядок"
        >
            <span>{{ displayNum }}</span>
            <span
                class="drag-dots"
                aria-hidden="true"
            >
                ⋮⋮
            </span>
        </div>

        <div class="bau-body">
            <div class="bau-top-row">
                <h3
                    class="bau-title"
                    :title="section.name"
                >
                    {{ section.name }}
                </h3>
                <div
                    class="card-actions"
                    @click.stop
                >
                    <button
                        type="button"
                        class="icon-act"
                        :class="{ active: section.isHiddenFromReview }"
                        :title="
                            section.isHiddenFromReview
                                ? 'Вернуть раздел в повторение'
                                : 'Скрыть раздел от повторения'
                        "
                        :aria-label="
                            section.isHiddenFromReview
                                ? 'Вернуть в повторение'
                                : 'Скрыть от повторения'
                        "
                        :aria-pressed="Boolean(section.isHiddenFromReview)"
                        @click="handleToggleHidden"
                    >
                        <svg
                            v-if="section.isHiddenFromReview"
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
                        title="Редактировать раздел"
                        aria-label="Редактировать"
                        @click="handleUpdate"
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
                        title="Удалить раздел"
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

            <div class="pill-row">
                <span class="pill">Карточек: {{ stats.total }}</span>
                <span
                    v-if="section.isHiddenFromReview"
                    class="pill muted-pill"
                >
                    Скрыт от повторения
                </span>
                <template v-else>
                    <span
                        v-if="stats.newCount"
                        class="pill ready"
                    >
                        Новые: {{ stats.newCount }}
                    </span>
                    <span
                        v-if="stats.overdueCount"
                        class="pill overdue"
                    >
                        Просрочено: {{ stats.overdueCount }}
                    </span>
                </template>
            </div>
        </div>
    </article>
</template>

<style scoped lang="scss">
    .bau-card {
        position: relative;
        display: grid;
        grid-template-columns: 60px 1fr;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: var(--radius);
        box-shadow: 6px 6px 0 var(--shadow);
        transition:
            transform 0.18s cubic-bezier(0.22, 1.3, 0.36, 1),
            box-shadow 0.18s ease,
            opacity 0.18s ease;
        cursor: pointer;
        overflow: hidden;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: 9px 10px 0 var(--hover-shadow);
                transform: translate(-3px, -4px);
            }
        }

        &.dragging {
            opacity: 0.42;
            transform: scale(0.97);
        }

        &.drag-over {
            outline: 3px dashed var(--accent-2);
            outline-offset: 4px;
            transform: scale(1.02);
        }

        &.is-hidden-review {
            opacity: 0.72;
            border-style: dashed;
        }
    }

    .bau-spine {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 13px 6px;
        font-family: var(--display);
        font-size: 1.12rem;
        font-weight: 900;
        border-right: 2.5px solid var(--border);
        cursor: grab;

        &:active {
            cursor: grabbing;
        }
    }

    .drag-dots {
        font-family: var(--mono);
        font-size: 0.85rem;
        line-height: 1;
        letter-spacing: 1px;
        opacity: 0.65;
    }

    .bau-body {
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 14px;
        min-width: 0;
        padding: 16px 16px 16px 18px;
    }

    .bau-top-row {
        position: relative;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
        min-width: 0;
    }

    .bau-title {
        display: -webkit-box;
        flex: 1 1 auto;
        min-width: 0;
        font-family: var(--display);
        font-size: 1rem;
        font-weight: 700;
        line-height: 1.32;
        overflow: hidden;
        text-overflow: ellipsis;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        word-break: normal;
        overflow-wrap: break-word;
        hyphens: none;
    }

    .card-actions {
        position: absolute;
        top: -4px;
        right: -4px;
        z-index: 2;
        display: flex;
        flex-shrink: 0;
        gap: 6px;
        padding: 4px 4px 4px 10px;
        background: var(--surface);
        border-radius: 10px;
        box-shadow: -8px 0 10px var(--surface);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease;
    }

    .icon-act.active {
        color: var(--on-accent-3);
        background: var(--accent-3);
    }

    .bau-card:focus-within .card-actions {
        opacity: 1;
        pointer-events: auto;
    }

    @media (hover: hover) and (pointer: fine) {
        .bau-card:hover .card-actions {
            opacity: 1;
            pointer-events: auto;
        }
    }

    .pill-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .muted-pill {
        color: var(--muted);
        border-style: dashed;
    }

    @media (max-width: 768px) {
        .bau-body {
            display: grid;
            grid-template-columns: minmax(0, 1fr) auto;
            grid-template-rows: auto 1fr;
            column-gap: 12px;
            row-gap: 10px;
            padding: 14px 12px 14px 16px;
        }

        .bau-top-row {
            display: contents;
        }

        .bau-title {
            grid-column: 1;
            grid-row: 1;
            -webkit-line-clamp: 3;
        }

        .pill-row {
            grid-column: 1;
            grid-row: 2;
            align-self: end;
        }

        .card-actions {
            position: static;
            grid-column: 2;
            grid-row: 1 / span 2;
            flex-direction: column;
            justify-content: center;
            padding: 0;
            background: transparent;
            border-radius: 0;
            box-shadow: none;
            opacity: 1;
            pointer-events: auto;
        }
    }

    @media (max-width: 400px) {
        .bau-title {
            font-size: 0.94rem;
        }
    }
</style>
