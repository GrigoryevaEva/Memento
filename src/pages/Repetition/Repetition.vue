<script setup lang="ts">
    import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import DataStateCard from '@/shared/ui/components/DataStateCard.vue';

    import { type Card, FIRST_LEVEL, isCardDueForRepetition, type SectionColor } from '@/domain';
    import { useAuthStore, useCardStore, useSectionStore } from '@/stores';

    import ProgressBar from './components/ProgressBar.vue';
    import ReviewCard from './components/ReviewCard.vue';

    type CardTransition = 'swipe-right' | 'swipe-left' | 'swipe-up' | 'nav-prev';

    const authStore = useAuthStore();
    const sectionStore = useSectionStore();
    const cardStore = useCardStore();
    const route = useRoute();
    const router = useRouter();

    const isInitialLoading = computed(
        () => authStore.isLoadingData && sectionStore.isEmpty && cardStore.isEmpty
    );
    const hasInitialError = computed(
        () => Boolean(authStore.dataError) && sectionStore.isEmpty && cardStore.isEmpty
    );

    const targetCardId = computed(() =>
        typeof route.query.cardId === 'string' ? route.query.cardId : null
    );

    const sessionQueue = ref<string[]>([]);
    const currentIndex = ref(0);
    const hideNewCards = ref(false);
    const initialTotal = ref(0);
    const completedCount = ref(0);
    const sessionInitialized = ref(false);
    const reviewStepKey = ref(0);
    const isAdvancing = ref(false);
    const exitDirection = ref<CardTransition>('swipe-right');

    const activeQueueCards = computed<Card[]>(() => {
        const result: Card[] = [];
        for (const id of sessionQueue.value) {
            const found = cardStore.getCardById(id);
            if (!found) continue;
            if (cardStore.isCardHidden(found)) continue;
            if (hideNewCards.value && found.repeatInfo.level === FIRST_LEVEL) continue;
            result.push(found);
        }
        return result;
    });

    watch(
        () => activeQueueCards.value.length,
        (len) => {
            if (len === 0) {
                currentIndex.value = 0;
            } else if (currentIndex.value >= len) {
                currentIndex.value = len - 1;
            }
        }
    );

    const newCardsInSessionCount = computed(() => {
        let count = 0;
        for (const id of sessionQueue.value) {
            const found = cardStore.getCardById(id);
            if (found && found.repeatInfo.level === FIRST_LEVEL) {
                count += 1;
            }
        }
        return count;
    });

    const currentCard = computed<Card | null>(() => {
        const list = activeQueueCards.value;
        if (!list.length) return null;
        const safeIdx = Math.min(Math.max(0, currentIndex.value), list.length - 1);
        const head = list[safeIdx];
        if (!head) return null;
        return {
            ...head,
            repeatInfo: { ...head.repeatInfo },
        };
    });

    const deckBackCount = computed(() =>
        Math.min(2, Math.max(0, activeQueueCards.value.length - 1))
    );

    const canNavigate = computed(() => activeQueueCards.value.length > 1);

    const effectiveTotal = computed(() =>
        Math.max(
            completedCount.value + activeQueueCards.value.length,
            initialTotal.value > 0 && !hideNewCards.value
                ? initialTotal.value
                : completedCount.value + activeQueueCards.value.length
        )
    );

    const focusTargetCard = (cardId: string | null) => {
        if (!cardId) return;
        const card = cardStore.getCardById(cardId);
        if (!card || cardStore.isCardHidden(card) || !isCardDueForRepetition(card, Date.now())) {
            return;
        }

        if (!sessionQueue.value.includes(cardId)) {
            sessionQueue.value = [cardId, ...sessionQueue.value];
            initialTotal.value = Math.max(initialTotal.value, sessionQueue.value.length);
            sessionInitialized.value = true;
        }

        if (hideNewCards.value && card.repeatInfo.level === FIRST_LEVEL) {
            hideNewCards.value = false;
        }

        const idx = activeQueueCards.value.findIndex((c) => c.id === cardId);
        if (idx !== -1) {
            currentIndex.value = idx;
        }
    };

    const initSession = () => {
        const due = cardStore.dueCards;
        if (due.length === 0 && !targetCardId.value) return;
        sessionQueue.value = due.map((card) => card.id);
        currentIndex.value = 0;
        initialTotal.value = due.length;
        completedCount.value = 0;
        sessionInitialized.value = sessionQueue.value.length > 0;
        focusTargetCard(targetCardId.value);
    };

    watch(
        [() => cardStore.dueCards.length, targetCardId],
        ([count, cardId]) => {
            if (!sessionInitialized.value && (count > 0 || Boolean(cardId))) {
                initSession();
            } else if (cardId) {
                focusTargetCard(cardId);
            }
        },
        { immediate: true }
    );

    const curSection = computed(() =>
        currentCard.value ? sectionStore.getSectionById(currentCard.value.sectionId) : undefined
    );

    const curSectionName = computed(() => curSection.value?.name ?? '');
    const curSectionColor = computed<SectionColor>(() => curSection.value?.color ?? 'blue');

    const getGhostSectionColor = (offset: number): SectionColor | null => {
        const list = activeQueueCards.value;
        if (list.length <= offset) return null;
        const safeIdx = Math.min(Math.max(0, currentIndex.value), list.length - 1);
        const nextCard = list[(safeIdx + offset) % list.length];
        if (!nextCard) return null;
        return sectionStore.getSectionById(nextCard.sectionId)?.color ?? 'blue';
    };

    const ghost1Color = computed(() => getGhostSectionColor(1));
    const ghost2Color = computed(() => getGhostSectionColor(2));

    const queuePositionParts = computed(() => {
        const total = effectiveTotal.value;
        const step = Math.min(completedCount.value + 1, Math.max(1, total));
        return {
            step: String(step).padStart(2, '0'),
            total: String(total).padStart(2, '0'),
        };
    });

    const handleGoHome = () => router.push(HOME_PATH);

    const handleNextCard = () => {
        if (isAdvancing.value || activeQueueCards.value.length <= 1) return;
        exitDirection.value = 'swipe-left';
        currentIndex.value = (currentIndex.value + 1) % activeQueueCards.value.length;
        reviewStepKey.value += 1;
    };

    const handlePrevCard = () => {
        if (isAdvancing.value || activeQueueCards.value.length <= 1) return;
        exitDirection.value = 'nav-prev';
        const len = activeQueueCards.value.length;
        currentIndex.value = (currentIndex.value - 1 + len) % len;
        reviewStepKey.value += 1;
    };

    const handleRemember = async (card: Card) => {
        if (isAdvancing.value) return;
        isAdvancing.value = true;
        exitDirection.value = 'swipe-right';
        try {
            const updated = await cardStore.rememberCard(card);
            if (!updated) return;

            sessionQueue.value = sessionQueue.value.filter((id) => id !== card.id);
            completedCount.value += 1;
            const nextLen = activeQueueCards.value.length;
            if (nextLen > 0 && currentIndex.value >= nextLen) {
                currentIndex.value = 0;
            }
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
            const nextLen = activeQueueCards.value.length;
            if (nextLen > 0 && currentIndex.value >= nextLen) {
                currentIndex.value = 0;
            }
            reviewStepKey.value += 1;
        } finally {
            isAdvancing.value = false;
        }
    };

    const handleKeydown = (e: KeyboardEvent) => {
        if (
            e.target instanceof HTMLElement &&
            e.target.closest('input, textarea, [contenteditable]')
        ) {
            return;
        }
        if (e.key === 'ArrowRight') {
            handleNextCard();
        } else if (e.key === 'ArrowLeft') {
            handlePrevCard();
        }
    };

    onMounted(() => {
        window.addEventListener('keydown', handleKeydown);
    });

    onBeforeUnmount(() => {
        window.removeEventListener('keydown', handleKeydown);
    });
</script>

<template>
    <div class="rep-stage">
        <DataStateCard
            v-if="isInitialLoading"
            mode="loading"
            title="Загружаем карточки для повторения…"
            description="Проверяем, какие карточки готовы к сессии."
        />

        <DataStateCard
            v-else-if="hasInitialError"
            mode="error"
            title="Не удалось загрузить повторение"
            :description="authStore.dataError ?? undefined"
            :is-busy="authStore.isLoadingData"
            @retry="authStore.loadUserData()"
        />

        <div
            v-else-if="currentCard"
            class="rep-center-bundle"
        >
            <div class="rep-meta-bar">
                <span
                    class="rep-section-pill"
                    :class="`sp-${curSectionColor}`"
                >
                    <span
                        class="rep-section-dot"
                        aria-hidden="true"
                    />
                    <span>{{ curSectionName.toUpperCase() }}</span>
                </span>
                <span class="rep-step-badge">
                    <span class="rep-step-cur">{{ queuePositionParts.step }}</span>
                    <span class="rep-step-sep">/</span>
                    <span>{{ queuePositionParts.total }}</span>
                </span>
            </div>

            <ProgressBar
                :completed="completedCount"
                :total="effectiveTotal"
            />

            <div class="swipe-deck-wrap">
                <button
                    v-if="canNavigate"
                    type="button"
                    class="deck-edge-arrow prev-card-btn"
                    title="Предыдущая карточка (←)"
                    aria-label="Предыдущая карточка"
                    :disabled="cardStore.isSubmitting || isAdvancing"
                    @click="handlePrevCard"
                >
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.6"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                </button>

                <button
                    v-if="canNavigate"
                    type="button"
                    class="deck-edge-arrow next-card-btn"
                    title="Следующая карточка (→)"
                    aria-label="Следующая карточка"
                    :disabled="cardStore.isSubmitting || isAdvancing"
                    @click="handleNextCard"
                >
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.6"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <polyline points="9 18 15 12 9 6" />
                    </svg>
                </button>

                <div
                    v-if="deckBackCount >= 2"
                    class="deck-ghost deck-ghost-2"
                    :class="ghost2Color ? `sp-${ghost2Color}` : ''"
                    aria-hidden="true"
                />
                <div
                    v-if="deckBackCount >= 1"
                    class="deck-ghost deck-ghost-1"
                    :class="ghost1Color ? `sp-${ghost1Color}` : ''"
                    aria-hidden="true"
                />

                <Transition
                    :name="exitDirection"
                    mode="out-in"
                >
                    <ReviewCard
                        :key="`${currentCard.id}-${reviewStepKey}`"
                        :card="currentCard"
                        :section-color="curSectionColor"
                        :section-name="curSectionName"
                        :disabled="cardStore.isSubmitting || isAdvancing"
                        :can-navigate="canNavigate"
                        :when-remember="handleRemember"
                        :when-forget="handleForget"
                        :when-next="handleNextCard"
                        :when-prev="handlePrevCard"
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
        height: calc(100dvh - 230px);
        max-height: calc(100dvh - 230px);
        max-width: 720px;
        margin: 0 auto;
        perspective: 1100px;
    }

    .rep-center-bundle {
        display: flex;
        flex-direction: column;
        justify-content: center;
        width: 100%;
        height: 100%;
        max-height: 100%;
        min-height: 0;
    }

    .rep-meta-bar {
        display: flex;
        flex-shrink: 0;
        flex-wrap: nowrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        min-width: 0;
        margin-bottom: 12px;
        font-family: var(--mono);
        font-size: 0.78rem;
        font-weight: 700;
    }

    .rep-section-pill {
        display: inline-flex;
        flex: 0 1 auto;
        align-items: center;
        gap: 8px;
        min-width: 0;
        padding: 5px 13px;
        font-family: var(--ui);
        font-size: 0.78rem;
        font-weight: 700;
        line-height: 1.3;
        letter-spacing: 0.04em;
        border: 2px solid var(--border);
        border-radius: 8px;
        box-shadow: 3px 3px 0 var(--shadow);
        overflow-wrap: break-word;
    }

    .rep-section-dot {
        flex-shrink: 0;
        width: 8px;
        height: 8px;
        background: currentColor;
        border-radius: 50%;
        opacity: 0.85;
    }

    .rep-step-badge {
        display: inline-flex;
        flex-shrink: 0;
        align-items: baseline;
        gap: 4px;
        padding: 5px 12px;
        color: var(--on-accent-1);
        font-family: var(--display);
        font-size: 0.82rem;
        font-weight: 800;
        white-space: nowrap;
        background: var(--accent-1);
        border: 2px solid var(--border);
        border-radius: 8px;
        box-shadow: 3px 3px 0 var(--shadow);
    }

    .rep-step-cur {
        color: var(--accent-3);
    }

    .rep-step-sep {
        opacity: 0.5;
    }

    .swipe-deck-wrap {
        position: relative;
        display: flex;
        flex: 0 1 auto;
        flex-direction: column;
        width: 100%;
        min-height: 0;
        padding-bottom: 18px;
    }

    .deck-edge-arrow {
        position: absolute;
        top: calc(50% - 9px);
        z-index: 6;
        display: grid;
        place-items: center;
        width: 38px;
        height: 38px;
        color: var(--ink);
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: 50%;
        box-shadow: 3px 3px 0 var(--shadow);
        transform: translateY(-50%);
        transition:
            background-color 0.15s ease,
            color 0.15s ease,
            transform 0.15s ease,
            box-shadow 0.15s ease;
        cursor: pointer;

        &.prev-card-btn {
            left: -19px;
        }

        &.next-card-btn {
            right: -19px;
        }

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                color: var(--on-accent-3);
                background: var(--accent-3);
                box-shadow: 4px 4px 0 var(--shadow);
                transform: translateY(-50%) scale(1.08);
            }
        }

        &:active:not(:disabled) {
            transform: translateY(-50%) scale(0.96);
        }

        &:disabled {
            opacity: 0.45;
            cursor: not-allowed;
        }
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
        box-shadow: 6px 6px 0 var(--shadow);
        transform: translateY(11px) scale(0.968);
        opacity: 0.94;
    }

    .deck-ghost-2 {
        z-index: 1;
        transform: translateY(22px) scale(0.935);
        opacity: 0.72;
    }

    .rep-footer-controls {
        display: flex;
        flex-shrink: 0;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 12px;
        margin-top: 14px;
    }

    .hide-new-toggle {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 9px 16px;
        color: var(--ink);
        font-family: var(--ui);
        font-size: 0.84rem;
        font-weight: 600;
        background: var(--surface);
        border: 2px solid var(--border);
        border-radius: 999px;
        box-shadow: 3px 3px 0 var(--shadow);
        cursor: pointer;
        user-select: none;
        transition:
            transform 0.14s ease,
            background-color 0.16s ease;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                background: var(--surface-soft);
                transform: translateY(-1px);
            }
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
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 16px;
        width: 100%;
        min-height: 300px;
        padding: 44px 28px;
        color: var(--on-accent-1);
        text-align: center;
        background: var(--accent-1);
        border: 3px solid var(--border);
        border-radius: 18px;
        box-shadow: 10px 10px 0 var(--ok);
        overflow: hidden;

        &::before {
            position: absolute;
            top: 0;
            right: 0;
            left: 0;
            height: 6px;
            content: '';
            background: repeating-linear-gradient(
                90deg,
                var(--ok) 0 18px,
                var(--accent-3) 18px 36px
            );
        }

        h2 {
            font-family: var(--display);
            font-size: clamp(1.5rem, 3vw, 2.2rem);
            font-weight: 900;
            text-transform: uppercase;
        }

        p {
            max-width: 440px;
            color: rgb(247 244 236 / 75%);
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
    .swipe-up-enter-active,
    .nav-prev-enter-active {
        transition:
            opacity 0.28s ease,
            transform 0.34s cubic-bezier(0.22, 1.18, 0.36, 1);
    }

    .swipe-right-leave-active,
    .swipe-left-leave-active,
    .swipe-up-leave-active,
    .nav-prev-leave-active {
        transition:
            opacity 0.22s ease-in,
            transform 0.26s cubic-bezier(0.4, 0, 0.85, 0.25);
        pointer-events: none;
    }

    .swipe-right-enter-from,
    .swipe-left-enter-from,
    .swipe-up-enter-from {
        opacity: 0;
        transform: translateY(14px) scale(0.96);
    }

    .nav-prev-enter-from {
        opacity: 0;
        transform: translate3d(-48px, 6px, 0) scale(0.97);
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
        transform: translate3d(0, -85%, 0) rotate(4deg) scale(0.93);
    }

    .nav-prev-leave-to {
        opacity: 0;
        transform: translate3d(48px, 6px, 0) scale(0.96);
    }

    @media (max-width: 768px) {
        .rep-stage {
            flex: 1 1 auto;
            width: 100%;
            height: 100%;
            max-height: 100%;
            min-height: 0;
            padding: 10px 0 var(--mobile-dock-clearance);
        }

        .rep-footer-controls {
            margin-top: 10px;
        }

        .empty-poster {
            min-height: 240px;
            padding: 28px 18px;
            box-shadow: 6px 6px 0 var(--shadow);
        }

        .deck-edge-arrow {
            width: 32px;
            height: 32px;

            &.prev-card-btn {
                left: -12px;
            }

            &.next-card-btn {
                right: -12px;
            }
        }
    }
</style>
