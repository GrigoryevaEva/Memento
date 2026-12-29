<script setup lang="ts">
    import { computed, ref, watch } from 'vue';
    import { useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import { type Card, FIRST_LEVEL, isCardDueForRepetition } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    import ProgressBar from './components/ProgressBar.vue';
    import ReviewCard from './components/ReviewCard.vue';

    type SwipeDirection = 'swipe-right' | 'swipe-left' | 'swipe-up';

    const sectionStore = useSectionStore();
    const cardStore = useCardStore();
    const router = useRouter();

    const sessionQueue = ref<string[]>([]);
    const skippedIds = ref<Set<string>>(new Set());
    const hideNewCards = ref(false);
    const initialTotal = ref(0);
    const completedCount = ref(0);
    const sessionInitialized = ref(false);
    const reviewStepKey = ref(0);
    const isAdvancing = ref(false);
    const exitDirection = ref<SwipeDirection>('swipe-right');

    const activeQueueCards = computed<Card[]>(() => {
        const result: Card[] = [];
        for (const id of sessionQueue.value) {
            if (skippedIds.value.has(id)) continue;
            const found = cardStore.getCardById(id);
            if (!found) continue;
            if (hideNewCards.value && found.repeatInfo.level === FIRST_LEVEL) continue;
            result.push(found);
        }
        return result;
    });

    const newCardsInSessionCount = computed(() => {
        let count = 0;
        for (const id of sessionQueue.value) {
            if (skippedIds.value.has(id)) continue;
            const found = cardStore.getCardById(id);
            if (found && found.repeatInfo.level === FIRST_LEVEL) {
                count += 1;
            }
        }
        return count;
    });

    const currentCard = computed<Card | null>(() => {
        const head = activeQueueCards.value[0];
        if (!head) return null;
        return {
            ...head,
            repeatInfo: { ...head.repeatInfo },
        };
    });

    const deckBackCount = computed(() =>
        Math.min(2, Math.max(0, activeQueueCards.value.length - 1))
    );

    const effectiveTotal = computed(() =>
        Math.max(
            completedCount.value + activeQueueCards.value.length,
            initialTotal.value > 0 && !hideNewCards.value && skippedIds.value.size === 0
                ? initialTotal.value
                : completedCount.value + activeQueueCards.value.length
        )
    );

    const initSession = () => {
        const due = cardStore.dueCards;
        if (due.length === 0) return;
        sessionQueue.value = due.map((card) => card.id);
        initialTotal.value = due.length;
        completedCount.value = 0;
        sessionInitialized.value = true;
    };

    watch(
        () => cardStore.dueCards.length,
        (count) => {
            if (!sessionInitialized.value && count > 0) {
                initSession();
            }
        },
        { immediate: true }
    );

    const curSectionName = computed(() =>
        currentCard.value
            ? sectionStore.getSectionById(currentCard.value.sectionId)?.name ?? ''
            : ''
    );

    const currentStep = computed(() =>
        Math.min(completedCount.value + 1, Math.max(1, effectiveTotal.value))
    );

    const handleGoHome = () => router.push(HOME_PATH);

    const handleRemember = async (card: Card) => {
        if (isAdvancing.value) return;
        isAdvancing.value = true;
        exitDirection.value = 'swipe-right';
        try {
            const updated = await cardStore.rememberCard(card);
            if (!updated) return;

            sessionQueue.value = sessionQueue.value.filter((id) => id !== card.id);
            completedCount.value += 1;
            reviewStepKey.value += 1;
        } finally {
            isAdvancing.value = false;
        }
    };

    const handleForget = async (card: Card) => {
        if (isAdvancing.value) return;
        isAdvancing.value = true;
        exitDirection.value = 'swipe-left';
        try {
            const updated = await cardStore.forgetCard(card);
            if (!updated) return;

            const remaining = sessionQueue.value.filter((id) => id !== card.id);
            if (isCardDueForRepetition(updated, Date.now())) {
                sessionQueue.value = [...remaining, card.id];
            } else {
                sessionQueue.value = remaining;
                completedCount.value += 1;
            }
            reviewStepKey.value += 1;
        } finally {
            isAdvancing.value = false;
        }
    };

    const handleSkip = (card: Card) => {
        if (isAdvancing.value) return;
        exitDirection.value = 'swipe-up';
        const nextSkipped = new Set(skippedIds.value);
        nextSkipped.add(card.id);
        skippedIds.value = nextSkipped;
        reviewStepKey.value += 1;
    };

    const handleRestoreSkipped = () => {
        skippedIds.value = new Set();
        reviewStepKey.value += 1;
    };
</script>

<template>
    <div class="rep-stage">
        <div
            v-if="currentCard"
            class="rep-center-bundle"
        >
            <div class="rep-meta-bar">
                <span class="rep-section-label"> РАЗДЕЛ «{{ curSectionName.toUpperCase() }}» </span>
                <span class="rep-step">{{ currentStep }} / {{ effectiveTotal }}</span>
            </div>

            <ProgressBar
                :completed="completedCount"
                :total="effectiveTotal"
            />

            <div class="swipe-deck-wrap">
                <div
                    v-if="deckBackCount >= 2"
                    class="deck-ghost deck-ghost-2"
                    aria-hidden="true"
                />
                <div
                    v-if="deckBackCount >= 1"
                    class="deck-ghost deck-ghost-1"
                    aria-hidden="true"
                />

                <Transition
                    :name="exitDirection"
                    mode="out-in"
                >
                    <ReviewCard
                        :key="`${currentCard.id}-${reviewStepKey}`"
                        :card="currentCard"
                        :disabled="cardStore.isSubmitting || isAdvancing"
                        :when-remember="handleRemember"
                        :when-forget="handleForget"
                        :when-skip="handleSkip"
                    />
                </Transition>
            </div>

            <div class="rep-footer-controls">
                <label class="hide-new-toggle">
                    <input
                        v-model="hideNewCards"
                        type="checkbox"
                        class="toggle-checkbox"
                    />
                    <span
                        class="toggle-track"
                        aria-hidden="true"
                    >
                        <span class="toggle-knob" />
                    </span>
                    <span class="toggle-text">Скрыть новые карточки</span>
                    <span
                        v-if="newCardsInSessionCount > 0"
                        class="toggle-badge"
                    >
                        {{ newCardsInSessionCount }}
                    </span>
                </label>
            </div>
        </div>

        <div
            v-else
            class="empty-state-center"
        >
            <div class="empty-poster">
                <div class="pill ok done-pill">СЕССИЯ ЗАВЕРШЕНА</div>
                <h2>Всё выучено!</h2>
                <p v-if="hideNewCards && newCardsInSessionCount > 0">
                    Остались только новые карточки ({{ newCardsInSessionCount }}), которые сейчас
                    скрыты фильтром.
                </p>
                <p v-else-if="skippedIds.size > 0">
                    Вы пропустили карточек в этой сессии: {{ skippedIds.size }}.
                </p>
                <p v-else>На данный момент нет карточек для повторения.</p>

                <div class="empty-actions">
                    <button
                        v-if="hideNewCards && newCardsInSessionCount > 0"
                        type="button"
                        class="btn-outline"
                        @click="hideNewCards = false"
                    >
                        Показать новые карточки
                    </button>
                    <button
                        v-if="skippedIds.size > 0"
                        type="button"
                        class="btn-outline"
                        @click="handleRestoreSkipped"
                    >
                        Вернуть пропущенные ({{ skippedIds.size }})
                    </button>
                    <button
                        type="button"
                        class="btn-block"
                        @click="handleGoHome"
                    >
                        На главную →
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .rep-stage {
        display: flex;
        flex-direction: column;
        justify-content: center;
        min-height: calc(100dvh - 230px);
        max-width: 720px;
        margin: 0 auto;
        perspective: 1100px;
    }

    .rep-center-bundle {
        width: 100%;
    }

    .rep-meta-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 10px;
        font-family: var(--mono);
        font-size: 0.78rem;
        font-weight: 700;
    }

    .rep-section-label {
        overflow-wrap: break-word;
    }

    .rep-step {
        color: var(--muted);
    }

    .swipe-deck-wrap {
        position: relative;
        width: 100%;
        padding-bottom: 18px;
    }

    .deck-ghost {
        position: absolute;
        inset: 0 0 18px;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: 18px;
        pointer-events: none;
        transition:
            transform 0.34s cubic-bezier(0.22, 1.2, 0.36, 1),
            opacity 0.28s ease;
    }

    .deck-ghost-1 {
        z-index: 2;
        background: var(--surface-soft);
        box-shadow: 6px 6px 0 var(--shadow);
        transform: translateY(10px) scale(0.968);
        opacity: 0.92;
    }

    .deck-ghost-2 {
        z-index: 1;
        background: var(--canvas);
        transform: translateY(20px) scale(0.935);
        opacity: 0.65;
    }

    .rep-footer-controls {
        display: flex;
        justify-content: center;
        margin-top: 18px;
    }

    .hide-new-toggle {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 9px 15px;
        color: var(--ink);
        font-family: var(--mono);
        font-size: 0.75rem;
        font-weight: 700;
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 999px;
        box-shadow: 3px 3px 0 var(--shadow);
        cursor: pointer;
        user-select: none;
        transition:
            transform 0.14s ease,
            background-color 0.16s ease;

        &:hover {
            background: var(--surface-soft);
            transform: translateY(-1px);
        }
    }

    .toggle-checkbox {
        position: absolute;
        width: 1px;
        height: 1px;
        opacity: 0;
        pointer-events: none;
    }

    .toggle-track {
        position: relative;
        display: inline-flex;
        align-items: center;
        width: 38px;
        height: 22px;
        padding: 2px;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 999px;
        transition: background-color 0.22s ease;
    }

    .toggle-knob {
        width: 14px;
        height: 14px;
        background: var(--ink);
        border-radius: 50%;
        transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .toggle-checkbox:checked + .toggle-track {
        background: var(--accent-3);

        .toggle-knob {
            background: var(--on-accent-3);
            transform: translateX(16px);
        }
    }

    .toggle-badge {
        padding: 1px 7px;
        color: var(--on-accent-3);
        font-size: 0.68rem;
        background: var(--accent-3);
        border: 1.5px solid var(--border);
        border-radius: 999px;
    }

    .empty-state-center {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
    }

    .empty-poster {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 16px;
        width: 100%;
        min-height: 300px;
        padding: 40px 24px;
        text-align: center;
        background: var(--surface);
        border: 3px solid var(--border);
        border-radius: 18px;
        box-shadow: 10px 10px 0 var(--shadow);

        h2 {
            font-family: var(--display);
            font-size: clamp(1.5rem, 3vw, 2.2rem);
            font-weight: 900;
            text-transform: uppercase;
        }

        p {
            max-width: 440px;
            color: var(--muted);
            font-size: 0.96rem;
        }
    }

    .empty-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
    }

    .done-pill {
        padding: 4px 12px;
    }

    /* Swipe Deck transitions */
    .swipe-right-enter-active,
    .swipe-left-enter-active,
    .swipe-up-enter-active {
        transition:
            opacity 0.28s ease,
            transform 0.34s cubic-bezier(0.22, 1.18, 0.36, 1);
    }

    .swipe-right-leave-active,
    .swipe-left-leave-active,
    .swipe-up-leave-active {
        transition:
            opacity 0.24s ease-in,
            transform 0.28s cubic-bezier(0.4, 0, 0.85, 0.25);
        pointer-events: none;
    }

    .swipe-right-enter-from,
    .swipe-left-enter-from,
    .swipe-up-enter-from {
        opacity: 0;
        transform: translateY(14px) scale(0.96);
    }

    .swipe-right-leave-to {
        opacity: 0;
        transform: translate3d(115%, -18px, 0) rotate(14deg);
    }

    .swipe-left-leave-to {
        opacity: 0;
        transform: translate3d(-115%, 16px, 0) rotate(-14deg);
    }

    .swipe-up-leave-to {
        opacity: 0;
        transform: translate3d(0, -95%, 0) rotate(5deg) scale(0.92);
    }

    @media (max-width: 768px) {
        .rep-stage {
            min-height: calc(100dvh - 170px);
        }
    }
</style>
