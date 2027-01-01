import Logger from 'js-logger';

import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { useNow } from '@vueuse/core';

import { ApiError, CardApi } from '@/api';
import {
    buildForgetUpdate,
    buildRememberUpdate,
    type Card,
    type CardStatus,
    getCardStatus as computeCardStatus,
    type CreateCardPayload,
    FIRST_LEVEL,
    isCardDueForRepetition,
    type UpdateCardPayload,
} from '@/domain';

import { useNotificationStore } from './notifications.store';
import { useSectionStore } from './sections.store';

export interface SectionCardStats {
    total: number;
    newCount: number;
    overdueCount: number;
    hiddenCount: number;
}

export const useCardStore = defineStore('cards', () => {
    const cards = ref<Card[]>([]);
    const isSubmitting = ref(false);

    const now = useNow({ interval: 30_000 });
    const nowMs = computed(() => now.value.getTime());

    const isEmpty = computed(() => cards.value.length === 0);

    const isCardHidden = (card: Card): boolean => {
        return (
            Boolean(card.isHiddenFromReview) || useSectionStore().isSectionHidden(card.sectionId)
        );
    };

    const dueCards = computed<Card[]>(() => {
        const hiddenIds = useSectionStore().hiddenSectionIds;
        return cards.value.filter(
            (card) =>
                !card.isHiddenFromReview &&
                !hiddenIds.has(card.sectionId) &&
                isCardDueForRepetition(card, nowMs.value)
        );
    });

    const hasDueCards = computed(() => dueCards.value.length > 0);

    const plannedCards = computed<Card[]>(() => {
        const hiddenIds = useSectionStore().hiddenSectionIds;
        return cards.value
            .filter(
                (card) =>
                    !card.isHiddenFromReview &&
                    !hiddenIds.has(card.sectionId) &&
                    card.repeatInfo.level !== FIRST_LEVEL
            )
            .sort((a, b) => a.repeatInfo.nextRepeat - b.repeatInfo.nextRepeat);
    });

    const getCardById = (cardId: string): Card | undefined => {
        return cards.value.find((card) => card.id === cardId);
    };

    const getCardsBySection = (sectionId: string): Card[] => {
        return cards.value
            .filter((card) => card.sectionId === sectionId)
            .sort((a, b) => b.createdAt - a.createdAt);
    };

    const getSectionStats = (sectionId: string): SectionCardStats => {
        let total = 0;
        let newCount = 0;
        let overdueCount = 0;
        let hiddenCount = 0;

        for (const card of cards.value) {
            if (card.sectionId !== sectionId) continue;
            total += 1;
            if (card.isHiddenFromReview) {
                hiddenCount += 1;
                continue;
            }
            if (card.repeatInfo.level === FIRST_LEVEL) {
                newCount += 1;
            } else if (computeCardStatus(card, nowMs.value) === 'overdue') {
                overdueCount += 1;
            }
        }

        return { total, newCount, overdueCount, hiddenCount };
    };

    const toggleCardHidden = async (cardId: string): Promise<Card | null> => {
        const card = getCardById(cardId);
        if (!card) return null;
        return updateCard(cardId, {
            isHiddenFromReview: !card.isHiddenFromReview,
        });
    };

    const getCardStatus = (card: Card): CardStatus => {
        return computeCardStatus(card, nowMs.value);
    };

    const setCards = (newCards: Card[]) => {
        cards.value = newCards;
    };

    const createCard = async (payload: CreateCardPayload): Promise<Card | null> => {
        const notifications = useNotificationStore();
        isSubmitting.value = true;
        try {
            const created = await CardApi.createCard(payload);
            cards.value.unshift(created);
            return created;
        } catch (error) {
            const message =
                error instanceof ApiError ? error.message : 'Не удалось создать карточку';
            Logger.error('createCard failed:', message);
            notifications.notifyError(message);
            return null;
        } finally {
            isSubmitting.value = false;
        }
    };

    const updateCard = async (cardId: string, payload: UpdateCardPayload): Promise<Card | null> => {
        const index = cards.value.findIndex((card) => card.id === cardId);
        if (index === -1) {
            Logger.error(`Card ${cardId} does not exist`);
            return null;
        }

        const notifications = useNotificationStore();
        isSubmitting.value = true;
        try {
            const updated = await CardApi.updateCard(cardId, payload);
            const currentIndex = cards.value.findIndex((card) => card.id === cardId);
            if (currentIndex !== -1) {
                cards.value[currentIndex] = updated;
            }
            return updated;
        } catch (error) {
            const message =
                error instanceof ApiError ? error.message : 'Не удалось обновить карточку';
            Logger.error('updateCard failed:', message);
            notifications.notifyError(message);
            return null;
        } finally {
            isSubmitting.value = false;
        }
    };

    const deleteCard = async (cardId: string): Promise<boolean> => {
        const index = cards.value.findIndex((card) => card.id === cardId);
        if (index === -1) {
            Logger.error(`Card ${cardId} does not exist`);
            return false;
        }

        const notifications = useNotificationStore();
        isSubmitting.value = true;
        try {
            await CardApi.deleteCard(cardId);
            const currentIndex = cards.value.findIndex((card) => card.id === cardId);
            if (currentIndex !== -1) {
                cards.value.splice(currentIndex, 1);
            }
            return true;
        } catch (error) {
            const message =
                error instanceof ApiError ? error.message : 'Не удалось удалить карточку';
            Logger.error('deleteCard failed:', message);
            notifications.notifyError(message);
            return false;
        } finally {
            isSubmitting.value = false;
        }
    };

    interface PendingDeleteEntry {
        timer: ReturnType<typeof setTimeout>;
        commit: (keepalive?: boolean) => Promise<void>;
    }

    const pendingDeletes = new Map<string, PendingDeleteEntry>();

    const restoreCards = (cardsToRestore: Card[]) => {
        const existingIds = new Set(cards.value.map((c) => c.id));
        const toAdd = cardsToRestore.filter((c) => !existingIds.has(c.id));
        if (toAdd.length > 0) {
            cards.value = [...toAdd, ...cards.value];
        }
    };

    const deleteCardWithUndo = (cardId: string, delayMs = 5000): boolean => {
        const index = cards.value.findIndex((card) => card.id === cardId);
        if (index === -1) {
            Logger.error(`Card ${cardId} does not exist`);
            return false;
        }

        const removedCard = cards.value[index]!;
        cards.value.splice(index, 1);

        const existingEntry = pendingDeletes.get(cardId);
        if (existingEntry) {
            clearTimeout(existingEntry.timer);
        }

        const notifications = useNotificationStore();

        const commitDelete = async (keepalive = false) => {
            if (!pendingDeletes.has(cardId)) return;
            pendingDeletes.delete(cardId);
            try {
                if (keepalive) {
                    await CardApi.deleteCard(cardId, { keepalive: true });
                } else {
                    await CardApi.deleteCard(cardId);
                }
            } catch (error) {
                const message =
                    error instanceof ApiError ? error.message : 'Не удалось удалить карточку';
                Logger.error('deleteCard failed:', message);
                restoreCards([removedCard]);
                notifications.notifyError(message);
            }
        };

        const timer = setTimeout(() => {
            void commitDelete(false);
        }, delayMs);
        pendingDeletes.set(cardId, { timer, commit: commitDelete });

        notifications.push('info', `Карточка «${removedCard.name}» удалена`, delayMs, {
            actionLabel: 'Отменить',
            onAction: () => {
                const activeEntry = pendingDeletes.get(cardId);
                if (activeEntry) {
                    clearTimeout(activeEntry.timer);
                    pendingDeletes.delete(cardId);
                    restoreCards([removedCard]);
                }
            },
        });

        return true;
    };

    const flushPendingDeletes = () => {
        const entries = Array.from(pendingDeletes.values());
        for (const entry of entries) {
            clearTimeout(entry.timer);
            void entry.commit(true);
        }
    };

    const rememberCard = async (card: Card): Promise<Card | null> => {
        const payload = buildRememberUpdate(card, Date.now());
        return updateCard(card.id, payload);
    };

    const forgetCard = async (card: Card): Promise<Card | null> => {
        const payload = buildForgetUpdate(card, Date.now());
        return updateCard(card.id, payload);
    };

    const removeCardsBySection = (sectionId: string): Card[] => {
        const removed: Card[] = [];
        const kept: Card[] = [];
        for (const card of cards.value) {
            if (card.sectionId === sectionId) {
                removed.push(card);
            } else {
                kept.push(card);
            }
        }
        cards.value = kept;
        return removed;
    };

    const reset = () => {
        pendingDeletes.forEach((entry) => clearTimeout(entry.timer));
        pendingDeletes.clear();
        cards.value = [];
        isSubmitting.value = false;
    };

    return {
        cards,
        nowMs,
        isEmpty,
        isSubmitting,
        dueCards,
        hasDueCards,
        plannedCards,
        getCardById,
        getCardsBySection,
        getSectionStats,
        getCardStatus,
        isCardHidden,
        toggleCardHidden,
        setCards,
        createCard,
        updateCard,
        deleteCard,
        deleteCardWithUndo,
        flushPendingDeletes,
        restoreCards,
        rememberCard,
        forgetCard,
        removeCardsBySection,
        reset,
    };
});
