<script setup lang="ts">
    import { computed, onBeforeUnmount, ref, watch } from 'vue';

    import { type Card, LAST_LEVEL, type SectionColor } from '@/domain';
    import { useCardStore } from '@/stores';

    interface Props {
        card: Card;
        sectionColor?: SectionColor;
        sectionName?: string;
        disabled?: boolean;
        canNavigate?: boolean;
        whenRemember: (card: Card) => void;
        whenForget: (card: Card) => void;
        whenNext?: () => void;
        whenPrev?: () => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        sectionColor: 'blue',
        sectionName: '',
        disabled: false,
        canNavigate: false,
        whenNext: undefined,
        whenPrev: undefined,
    });

    const cardStore = useCardStore();
    const isTextVisible = ref(false);
    const typedText = ref('');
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

        if (
            !fullText ||
            prefersReducedMotion ||
            import.meta.env.MODE === 'test' ||
            typeof requestAnimationFrame !== 'function'
        ) {
            typedText.value = fullText;
            return;
        }

        const chars = Array.from(fullText);
        const totalChars = chars.length;
        const duration = Math.min(850, Math.max(240, totalChars * 14));
        const startTime = performance.now();

        typedText.value = '';
        isTyping.value = true;

        const tick = (now: number) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / duration);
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

    onBeforeUnmount(() => {
        stopTyping();
    });

    // Touch & pointer horizontal swipe state for navigating cards
    const isDragging = ref(false);
    const dragX = ref(0);
    let startX = 0;
    let startY = 0;
    let swipeAxis: 'none' | 'x' | 'y' = 'none';
    let activePointerId: number | null = null;

    watch(
        () => props.card.id,
        () => {
            stopTyping();
            typedText.value = '';
            isTextVisible.value = false;
            isDragging.value = false;
            dragX.value = 0;
            swipeAxis = 'none';
            activePointerId = null;
        }
    );

    const status = computed(() => cardStore.getCardStatus(props.card));
    const statusClass = computed(() => {
        if (status.value === 'overdue') return 'overdue';
        return props.card.repeatInfo.level === 0 ? 'ready' : 'warn';
    });
    const statusLabel = computed(() => {
        if (status.value === 'overdue') return 'Просрочено';
        return props.card.repeatInfo.level === 0 ? 'Новая' : 'К повторению';
    });
    const levelTicks = computed(() => {
        const filled = Math.round((props.card.repeatInfo.level / LAST_LEVEL) * 6);
        return Array.from({ length: 6 }, (_, i) => i < filled);
    });

    const dragStyle = computed(() => {
        if (!isDragging.value && dragX.value === 0) return {};
        const rotate = Math.max(-10, Math.min(10, dragX.value * 0.035));
        return {
            transform: `translate3d(${dragX.value}px, 0, 0) rotate(${rotate}deg)`,
            transition: isDragging.value
                ? 'none'
                : 'transform 0.34s cubic-bezier(0.34, 1.56, 0.64, 1)',
        };
    });

    const shouldIgnoreStart = (target: EventTarget | null) =>
        target instanceof HTMLElement &&
        Boolean(target.closest('button, a, input, textarea, .rep-a'));

    const beginSwipe = (clientX: number, clientY: number) => {
        startX = clientX;
        startY = clientY;
        swipeAxis = 'none';
        isDragging.value = true;
    };

    const moveSwipe = (clientX: number, clientY: number): boolean => {
        if (!isDragging.value) return false;
        const dx = clientX - startX;
        const dy = clientY - startY;

        if (swipeAxis === 'none') {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return false;
            swipeAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        }

        if (swipeAxis === 'x') {
            dragX.value = dx;
            return true;
        }
        return false;
    };

    const finishSwipe = () => {
        if (!isDragging.value) return;
        const dx = dragX.value;
        const axis = swipeAxis;
        isDragging.value = false;
        dragX.value = 0;
        swipeAxis = 'none';

        if (axis !== 'x' || !props.canNavigate) return;

        if (dx < -65) {
            props.whenNext?.();
        } else if (dx > 65) {
            props.whenPrev?.();
        }
    };

    // Touch events (reliable on iOS Safari & Android)
    const onTouchStart = (e: TouchEvent) => {
        if (props.disabled || !props.canNavigate || e.touches.length !== 1) return;
        if (shouldIgnoreStart(e.target)) return;
        const touch = e.touches[0]!;
        beginSwipe(touch.clientX, touch.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
        if (!isDragging.value || e.touches.length !== 1) return;
        const touch = e.touches[0]!;
        const capturedX = moveSwipe(touch.clientX, touch.clientY);
        if (capturedX && e.cancelable) {
            e.preventDefault();
        }
    };

    const onTouchEnd = () => {
        finishSwipe();
    };

    // Mouse pointer events (desktop drag)
    const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        if (props.disabled || !props.canNavigate || e.button !== 0) return;
        if (shouldIgnoreStart(e.target)) return;
        activePointerId = e.pointerId;
        beginSwipe(e.clientX, e.clientY);
        (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
        if (e.pointerType === 'touch' || activePointerId !== e.pointerId) return;
        moveSwipe(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
        if (e.pointerType === 'touch' || activePointerId !== e.pointerId) return;
        activePointerId = null;
        finishSwipe();
    };

    const handleCheckText = () => {
        isTextVisible.value = true;
        startTyping(props.card.text);
    };

    const handleRemember = () => {
        props.whenRemember(props.card);
    };

    const handleForget = () => {
        props.whenForget(props.card);
    };
</script>

<template>
    <div
        class="rep-poster"
        :class="{ 'is-dragging': isDragging }"
        :style="dragStyle"
        @touchstart="onTouchStart"
        @touchmove="onTouchMove"
        @touchend="onTouchEnd"
        @touchcancel="onTouchEnd"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
    >
        <div
            class="rep-color-band"
            :class="`sp-${sectionColor}`"
        >
            <span
                class="pill stage-pill"
                :class="statusClass"
            >
                {{ statusLabel }}
            </span>

            <div class="band-level">
                <span class="band-level-text">
                    ЭТАП {{ card.repeatInfo.level }}/{{ LAST_LEVEL }}
                </span>
                <span
                    class="level-ticks"
                    aria-hidden="true"
                >
                    <span
                        v-for="(filled, i) in levelTicks"
                        :key="i"
                        class="level-tick"
                        :class="{ filled }"
                    />
                </span>
            </div>
        </div>

        <div class="rep-poster-body">
            <div class="rep-head">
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
                    <span>{{ typedText }}</span>
                    <span
                        v-if="isTyping"
                        class="type-cursor"
                        aria-hidden="true"
                    />
                </div>
                <div
                    v-else
                    key="cue"
                    class="rep-cue"
                >
                    <span class="cue-tag">АКТИВНОЕ ВСПОМИНАНИЕ</span>
                    <span class="cue-text"> ВСПОМНИТЕ СОДЕРЖИМОЕ КАРТОЧКИ ПЕРЕД ПРОВЕРКОЙ </span>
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
                    class="btn-outline check-btn"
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
    </div>
</template>

<style scoped lang="scss">
    .rep-poster {
        position: relative;
        z-index: 3;
        display: flex;
        flex: 0 1 auto;
        flex-direction: column;
        min-height: min(360px, 100%);
        max-height: 100%;
        background: var(--surface);
        border: 3px solid var(--border);
        border-radius: 18px;
        box-shadow: 10px 10px 0 var(--shadow);
        overflow: hidden;
        user-select: none;
        touch-action: pan-y;
        will-change: transform;

        &.is-dragging {
            cursor: grabbing;
        }
    }

    .rep-color-band {
        display: flex;
        flex-shrink: 0;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 24px;
        border-bottom: 2.5px solid var(--border);
    }

    .band-level {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 4px 10px;
        font-family: var(--mono);
        font-size: 0.72rem;
        font-weight: 700;
        background: color-mix(in srgb, var(--sp-ink, currentColor) 16%, transparent);
        border-radius: 8px;
    }

    .level-ticks {
        display: inline-flex;
        gap: 3px;
    }

    .level-tick {
        width: 6px;
        height: 11px;
        background: currentColor;
        border-radius: 2px;
        opacity: 0.25;

        &.filled {
            opacity: 1;
        }
    }

    .rep-poster-body {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        justify-content: space-between;
        gap: clamp(12px, 2vh, 20px);
        min-height: 0;
        padding: clamp(16px, 2.5vh, 24px) 34px clamp(18px, 2.8vh, 28px);
        overflow: hidden;
    }

    .rep-head {
        flex-shrink: 0;
    }

    .rep-q {
        font-family: var(--display);
        font-size: clamp(1.35rem, 2.6vw, 2.05rem);
        font-weight: 900;
        line-height: 1.18;
        overflow-wrap: break-word;
    }

    .rep-a {
        flex: 1 1 auto;
        min-height: 0;
        max-width: 68ch;
        padding: 6px 4px 6px 2px;
        color: var(--ink);
        font-size: 1rem;
        line-height: 1.72;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        white-space: pre-wrap;
        overflow-wrap: break-word;
        user-select: text;
        touch-action: pan-y;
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

    .rep-cue {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        min-height: 0;
        padding: clamp(16px, 3vh, 32px) 22px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.82rem;
        text-align: center;
        background-color: var(--canvas);
        background-image: radial-gradient(var(--grid-dot) 1.5px, transparent 0);
        background-size: 16px 16px;
        border: 2px dashed var(--border);
        border-radius: 12px;
    }

    .cue-tag {
        padding: 3px 10px;
        color: var(--sp-blue-ink);
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        background: var(--sp-blue);
        border: 1.5px solid var(--border);
        border-radius: 6px;
    }

    .cue-text {
        font-weight: 700;
    }

    .rep-actions {
        display: grid;
        flex-shrink: 0;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
    }

    .check-btn {
        color: var(--sp-yellow-ink);
        font-weight: 700;
        background: var(--sp-yellow);
        box-shadow: 4px 4px 0 var(--btn-shadow);

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background: var(--sp-yellow);
                box-shadow: 6px 6px 0 var(--btn-shadow);
                transform: translate(-2px, -2px);
            }
        }

        &:active:not(:disabled) {
            box-shadow: 2px 2px 0 var(--btn-shadow);
            transform: translate(1px, 1px);
        }
    }

    .forget-btn {
        color: var(--on-accent-2);
        font-weight: 700;
        background: var(--accent-2);
        box-shadow: 4px 4px 0 var(--btn-shadow);

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background: var(--accent-2);
                box-shadow: 6px 6px 0 var(--btn-shadow);
                transform: translate(-2px, -2px);
            }
        }

        &:active:not(:disabled) {
            box-shadow: 2px 2px 0 var(--btn-shadow);
            transform: translate(1px, 1px);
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
            min-height: min(290px, 100%);
            max-height: 100%;
            box-shadow: 7px 7px 0 var(--shadow);
        }

        .rep-color-band {
            padding: 9px 14px;
        }

        .rep-poster-body {
            gap: 14px;
            padding: 16px 30px 18px;
        }

        .rep-q {
            font-size: clamp(1.12rem, 4.6vw, 1.45rem);
        }

        .rep-cue {
            padding: 20px 14px;
        }

        .rep-actions {
            grid-template-columns: 1fr;
            gap: 8px;
        }
    }
</style>
