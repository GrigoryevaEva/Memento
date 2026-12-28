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

export interface SectionCardStats {
    total: number;
    newCount: number;
    overdueCount: number;
}

export const useCardStore = defineStore('cards', () => {
    const cards = ref<Card[]>([]);
    const isSubmitting = ref(false);

    const now = useNow({ interval: 30_000 });
    const nowMs = computed(() => now.value.getTime());

    const isEmpty = computed(() => cards.value.length === 0);

    const dueCards = computed<Card[]>(() =>
        cards.value.filter((card) => isCardDueForRepetition(card, nowMs.value))
    );

    const hasDueCards = computed(() => dueCards.value.length > 0);

    const plannedCards = computed<Card[]>(() =>
        cards.value
            .filter((card) => card.repeatInfo.level !== FIRST_LEVEL)
            .sort((a, b) => a.repeatInfo.nextRepeat - b.repeatInfo.nextRepeat)
    );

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

        for (const card of cards.value) {
            if (card.sectionId !== sectionId) continue;
            total += 1;
            if (card.repeatInfo.level === FIRST_LEVEL) {
                newCount += 1;
            } else if (computeCardStatus(card, nowMs.value) === 'overdue') {
                overdueCount += 1;
            }
        }

        return { total, newCount, overdueCount };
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

    const rememberCard = async (card: Card): Promise<Card | null> => {
        const payload = buildRememberUpdate(card, Date.now());
        return updateCard(card.id, payload);
    };

    const forgetCard = async (card: Card): Promise<Card | null> => {
        const payload = buildForgetUpdate(card, Date.now());
        return updateCard(card.id, payload);
    };

    const removeCardsBySection = (sectionId: string) => {
        cards.value = cards.value.filter((card) => card.sectionId !== sectionId);
    };

    const reset = () => {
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
        setCards,
        createCard,
        updateCard,
        deleteCard,
        rememberCard,
        forgetCard,
        removeCardsBySection,
        reset,
    };
});
