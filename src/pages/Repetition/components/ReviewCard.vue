<script setup lang="ts">
    import { computed, ref, watch } from 'vue';

    import type { Card } from '@/domain';
    import { useCardStore } from '@/stores';

    interface Props {
        card: Card;
        disabled?: boolean;
        canNavigate?: boolean;
        whenRemember: (card: Card) => void;
        whenForget: (card: Card) => void;
        whenNext?: () => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        disabled: false,
        canNavigate: false,
        whenNext: undefined,
    });

    const cardStore = useCardStore();
    const isTextVisible = ref(false);

    // Swipe Deck interactive drag state
    const isDragging = ref(false);
    const dragX = ref(0);
    const dragY = ref(0);
    let pointerStartX = 0;
    let pointerStartY = 0;
    let activePointerId: number | null = null;

    watch(
        () => props.card.id,
        () => {
            isTextVisible.value = false;
            isDragging.value = false;
            dragX.value = 0;
            dragY.value = 0;
        }
    );

    const status = computed(() => cardStore.getCardStatus(props.card));
    const statusClass = computed(() => (status.value === 'overdue' ? 'overdue' : 'ready'));
    const statusLabel = computed(() => {
        if (status.value === 'overdue') return 'Просрочено';
        return props.card.repeatInfo.level === 0 ? 'Новая' : 'К повторению';
    });

    const swipeHint = computed<'remember' | 'forget' | 'skip' | null>(() => {
        if (!isDragging.value) return null;
        if (dragX.value > 55) return 'remember';
        if (dragX.value < -55) return 'forget';
        if (dragY.value < -65 && Math.abs(dragX.value) < 60 && props.canNavigate && props.whenNext)
            return 'skip';
        return null;
    });

    const swipeHintLabel = computed(() => {
        if (swipeHint.value === 'remember') return 'ПОМНЮ ✓';
        if (swipeHint.value === 'forget') return 'ПОВТОРИТЬ ✕';
        if (swipeHint.value === 'skip') return 'ПОЗЖЕ ↷';
        return '';
    });

    const dragStyle = computed(() => {
        if (!isDragging.value && dragX.value === 0 && dragY.value === 0) return {};
        const rotate = Math.max(-16, Math.min(16, dragX.value * 0.055));
        return {
            transform: `translate3d(${dragX.value}px, ${dragY.value}px, 0) rotate(${rotate}deg)`,
            transition: isDragging.value
                ? 'none'
                : 'transform 0.36s cubic-bezier(0.34, 1.56, 0.64, 1)',
        };
    });

    const onPointerDown = (e: PointerEvent) => {
        if (props.disabled) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('button, a, input, textarea, .rep-a')) return;
        activePointerId = e.pointerId;
        pointerStartX = e.clientX;
        pointerStartY = e.clientY;
        isDragging.value = true;
        (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
        if (!isDragging.value || activePointerId !== e.pointerId) return;
        dragX.value = e.clientX - pointerStartX;
        dragY.value = (e.clientY - pointerStartY) * 0.65;
    };

    const onPointerUp = (e: PointerEvent) => {
        if (!isDragging.value || activePointerId !== e.pointerId) return;
        activePointerId = null;
        const dx = dragX.value;
        const dy = dragY.value;
        isDragging.value = false;
        dragX.value = 0;
        dragY.value = 0;

        if (dx > 95) {
            props.whenRemember(props.card);
        } else if (dx < -95) {
            props.whenForget(props.card);
        } else if (dy < -90 && Math.abs(dx) < 70 && props.canNavigate && props.whenNext) {
            props.whenNext();
        }
    };

    const handleCheckText = () => {
        isTextVisible.value = true;
    };

    const handleRemember = () => {
        props.whenRemember(props.card);
    };

    const handleForget = () => {
        props.whenForget(props.card);
    };

    const handleNext = () => {
        props.whenNext?.();
    };
</script>

<template>
    <div
        class="rep-poster"
        :class="{
            'is-dragging': isDragging,
            'hint-remember': swipeHint === 'remember',
            'hint-forget': swipeHint === 'forget',
            'hint-skip': swipeHint === 'skip',
        }"
        :style="dragStyle"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
    >
        <div
            v-if="swipeHint"
            class="swipe-stamp"
            :class="`stamp-${swipeHint}`"
            aria-hidden="true"
        >
            {{ swipeHintLabel }}
        </div>

        <div class="rep-head">
            <div class="rep-head-row">
                <span
                    class="pill stage-pill"
                    :class="statusClass"
                >
                    {{ statusLabel }} · ЭТАП {{ card.repeatInfo.level }}
                </span>

                <button
                    v-if="canNavigate && whenNext"
                    type="button"
                    class="skip-btn"
                    title="Перейти к следующей карточке"
                    :disabled="disabled"
                    @click="handleNext"
                >
                    Позже ↷
                </button>
            </div>
            <h2 class="rep-q">{{ card.name }}</h2>
        </div>

        <Transition
            name="answer-reveal"
            mode="out-in"
        >
            <div
                v-if="isTextVisible"
                key="answer"
                class="rep-a"
            >
                {{ card.text }}
            </div>
            <div
                v-else
                key="cue"
                class="rep-cue"
            >
                ВСПОМНИТЕ СОДЕРЖИМОЕ КАРТОЧКИ ПЕРЕД ПРОВЕРКОЙ
            </div>
        </Transition>

        <div
            v-if="isTextVisible"
            class="rep-actions"
        >
            <button
                type="button"
                class="btn-outline forget-btn"
                :disabled="disabled"
                @click="handleForget"
            >
                ✕ Нужно повторить
            </button>
            <button
                type="button"
                class="btn-block completeButton remember-btn"
                :disabled="disabled"
                @click="handleRemember"
            >
                ✓ Помню отлично
            </button>
        </div>

        <div
            v-else
            class="rep-actions"
        >
            <button
                type="button"
                class="btn-outline"
                :disabled="disabled"
                @click="handleCheckText"
            >
                Проверить себя
            </button>
            <button
                type="button"
                class="btn-block completeButton"
                :disabled="disabled"
                @click="handleRemember"
            >
                ✓ Помню отлично
            </button>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .rep-poster {
        position: relative;
        z-index: 3;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 24px;
        min-height: 370px;
        padding: 32px;
        background: var(--surface);
        border: 3px solid var(--border);
        border-radius: 18px;
        box-shadow: 10px 10px 0 var(--shadow);
        user-select: none;
        touch-action: pan-y;
        will-change: transform;

        &.is-dragging {
            cursor: grabbing;
        }

        &.hint-remember {
            border-color: var(--ok);
            box-shadow: 10px 10px 0 var(--ok);
        }

        &.hint-forget {
            border-color: var(--accent-2);
            box-shadow: 10px 10px 0 var(--accent-2);
        }

        &.hint-skip {
            border-color: var(--muted);
        }
    }

    .swipe-stamp {
        position: absolute;
        top: 18px;
        right: 22px;
        z-index: 5;
        padding: 6px 12px;
        font-family: var(--display);
        font-size: 0.78rem;
        font-weight: 900;
        letter-spacing: 0.06em;
        border: 2.5px solid var(--border);
        border-radius: 8px;
        pointer-events: none;
        transform: rotate(6deg);

        &.stamp-remember {
            color: var(--on-ok);
            background: var(--ok);
        }

        &.stamp-forget {
            color: var(--on-accent-2);
            background: var(--accent-2);
            transform: rotate(-6deg);
        }

        &.stamp-skip {
            color: var(--ink);
            background: var(--accent-3);
            transform: rotate(0deg);
        }
    }

    .rep-head-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 14px;
    }

    .skip-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 11px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        background: var(--canvas);
        border: 1.5px solid var(--border);
        border-radius: 8px;
        transition:
            color 0.15s ease,
            background-color 0.15s ease,
            transform 0.14s ease;
        cursor: pointer;

        &:hover:not(:disabled) {
            color: var(--ink);
            background: var(--surface-soft);
            transform: translateY(-1px);
        }

        &:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    }

    .rep-q {
        font-family: var(--display);
        font-size: clamp(1.45rem, 2.8vw, 2.15rem);
        font-weight: 900;
        line-height: 1.18;
        overflow-wrap: break-word;
    }

    .rep-a {
        max-height: 320px;
        padding: 18px 20px;
        line-height: 1.68;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 12px;
        overflow-y: auto;
        white-space: pre-wrap;
        overflow-wrap: break-word;
        user-select: text;
    }

    .rep-cue {
        padding: 36px 20px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.82rem;
        text-align: center;
        border: 2px dashed var(--border);
        border-radius: 12px;
    }

    .rep-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
    }

    .forget-btn {
        color: var(--on-accent-2);
        background: var(--accent-2);

        &:hover:not(:disabled) {
            background: var(--accent-2);
            opacity: 0.92;
        }
    }

    .remember-btn {
        color: var(--on-ok);
        background: var(--ok);
    }

    .answer-reveal-enter-active,
    .answer-reveal-leave-active {
        transition:
            opacity 0.24s ease,
            transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .answer-reveal-enter-from {
        opacity: 0;
        transform: translateY(10px) scale(0.98);
    }

    .answer-reveal-leave-to {
        opacity: 0;
        transform: translateY(-6px);
    }

    @media (max-width: 768px) {
        .rep-poster {
            min-height: 320px;
            padding: 22px 18px;
        }

        .rep-actions {
            grid-template-columns: 1fr;
        }
    }
</style>
