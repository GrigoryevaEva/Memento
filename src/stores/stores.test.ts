import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createPinia, setActivePinia } from 'pinia';

import { AuthApi, CardApi, SectionApi } from '@/api';
import type { Card, Section } from '@/domain';

import { useAuthStore, useCardStore, useNotificationStore, useSectionStore } from './index';

const sectionA: Section = { id: 'sec-a', name: 'English', color: 'blue' };
const sectionB: Section = { id: 'sec-b', name: 'Poetry', color: 'pink' };

const card1: Card = {
    id: 'card-1',
    sectionId: 'sec-a',
    name: 'Hello',
    text: 'Привет',
    createdAt: 1_750_000_000_000,
    forgetCount: 0,
    repeatInfo: { level: 0, nextRepeat: 0 },
};

const card2: Card = {
    id: 'card-2',
    sectionId: 'sec-a',
    name: 'World',
    text: 'Мир',
    createdAt: 1_750_000_010_000,
    forgetCount: 1,
    repeatInfo: { level: 1, nextRepeat: 1_700_000_000_000 },
};

describe('Pinia stores', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        vi.restoreAllMocks();
    });

    it('updates and deletes the exact card by id (no toRaw/indexOf bug)', async () => {
        const cardStore = useCardStore();
        cardStore.setCards([card1, card2]);

        const updatedCard1: Card = { ...card1, name: 'Hello Updated' };
        vi.spyOn(CardApi, 'updateCard').mockResolvedValueOnce(updatedCard1);
        vi.spyOn(CardApi, 'deleteCard').mockResolvedValueOnce(undefined);

        await cardStore.updateCard('card-1', { name: 'Hello Updated' });
        expect(cardStore.cards.map((c) => c.name)).toEqual(['Hello Updated', 'World']);

        await cardStore.deleteCard('card-1');
        expect(cardStore.cards.map((c) => c.id)).toEqual(['card-2']);
    });

    it('clears sections and cards on logout and loads fresh data on next login', async () => {
        const authStore = useAuthStore();
        const sectionStore = useSectionStore();
        const cardStore = useCardStore();

        vi.spyOn(AuthApi, 'login').mockResolvedValueOnce({
            id: 'u1',
            email: 'first@example.com',
            createdAt: 1_750_000_000_000,
        });
        vi.spyOn(SectionApi, 'getSections').mockResolvedValueOnce({
            sections: [sectionA],
            cards: [card1],
        });

        expect(await authStore.login({ email: 'first@example.com', password: 'secret' })).toBe(
            true
        );
        expect(sectionStore.sections).toHaveLength(1);
        expect(cardStore.cards).toHaveLength(1);

        vi.spyOn(AuthApi, 'logout').mockResolvedValueOnce(undefined);
        await authStore.logout();

        expect(authStore.isAuthenticated).toBe(false);
        expect(sectionStore.sections).toHaveLength(0);
        expect(cardStore.cards).toHaveLength(0);

        vi.spyOn(AuthApi, 'login').mockResolvedValueOnce({
            id: 'u2',
            email: 'second@example.com',
            createdAt: 1_750_000_000_000,
        });
        vi.spyOn(SectionApi, 'getSections').mockResolvedValueOnce({
            sections: [sectionB],
            cards: [],
        });

        expect(await authStore.login({ email: 'second@example.com', password: 'secret' })).toBe(
            true
        );
        expect(sectionStore.sections.map((s) => s.id)).toEqual(['sec-b']);
        expect(cardStore.cards).toHaveLength(0);
    });

    it('deletes section together with its cards', async () => {
        const sectionStore = useSectionStore();
        const cardStore = useCardStore();

        sectionStore.setSections([sectionA, sectionB]);
        cardStore.setCards([card1, card2]);

        vi.spyOn(SectionApi, 'deleteSection').mockResolvedValueOnce(undefined);
        const ok = await sectionStore.deleteSection('sec-a');

        expect(ok).toBe(true);
        expect(sectionStore.sections.map((s) => s.id)).toEqual(['sec-b']);
        expect(cardStore.cards).toHaveLength(0);
    });

    it('computes section card stats reactively', () => {
        const cardStore = useCardStore();
        cardStore.setCards([card1, card2]);

        expect(cardStore.getSectionStats('sec-a')).toEqual({
            total: 2,
            newCount: 1,
            overdueCount: 1,
            hiddenCount: 0,
        });
    });

    it('pushes and dismisses toast notifications', () => {
        const notifications = useNotificationStore();
        const id = notifications.push('error', 'Ошибка сети', 0);
        expect(notifications.items).toHaveLength(1);

        notifications.dismiss(id);
        expect(notifications.items).toHaveLength(0);
    });

    it('supports Undo toast for deleting sections and cards without premature API calls', async () => {
        vi.useFakeTimers();
        try {
            const sectionStore = useSectionStore();
            const cardStore = useCardStore();
            const notifications = useNotificationStore();

            sectionStore.setSections([sectionA, sectionB]);
            cardStore.setCards([card1, card2]);

            const deleteSectionSpy = vi
                .spyOn(SectionApi, 'deleteSection')
                .mockResolvedValue(undefined);
            const deleteCardSpy = vi.spyOn(CardApi, 'deleteCard').mockResolvedValue(undefined);

            expect(cardStore.deleteCardWithUndo('card-1', 5000)).toBe(true);
            expect(cardStore.cards.map((c) => c.id)).toEqual(['card-2']);
            expect(notifications.items).toHaveLength(1);
            expect(notifications.items[0]?.actionLabel).toBe('Отменить');

            notifications.items[0]?.onAction?.();
            expect(cardStore.cards.map((c) => c.id)).toContain('card-1');
            await vi.advanceTimersByTimeAsync(6000);
            expect(deleteCardSpy).not.toHaveBeenCalled();

            notifications.clear();
            expect(sectionStore.deleteSectionWithUndo('sec-a', 5000)).toBe(true);
            expect(sectionStore.sections.map((s) => s.id)).toEqual(['sec-b']);
            expect(cardStore.cards).toHaveLength(0);
            expect(notifications.items[0]?.actionLabel).toBe('Отменить');

            notifications.items[0]?.onAction?.();
            expect(sectionStore.sections.map((s) => s.id)).toEqual(['sec-a', 'sec-b']);
            expect(cardStore.cards).toHaveLength(2);
            await vi.advanceTimersByTimeAsync(6000);
            expect(deleteSectionSpy).not.toHaveBeenCalled();

            notifications.clear();
            expect(sectionStore.deleteSectionWithUndo('sec-b', 5000)).toBe(true);
            await vi.advanceTimersByTimeAsync(5000);
            expect(deleteSectionSpy).toHaveBeenCalledWith('sec-b');
        } finally {
            vi.useRealTimers();
        }
    });

    it('excludes cards of hidden sections from dueCards and plannedCards', () => {
        const sectionStore = useSectionStore();
        const cardStore = useCardStore();

        sectionStore.setSections([
            { ...sectionA, isHiddenFromReview: true },
            { ...sectionB, isHiddenFromReview: false },
        ]);
        const cardInB: Card = {
            ...card2,
            id: 'card-3',
            sectionId: 'sec-b',
            repeatInfo: { level: 2, nextRepeat: Date.now() + 86_400_000 },
        };
        cardStore.setCards([card1, card2, cardInB]);

        expect(cardStore.dueCards).toEqual([]);
        expect(cardStore.plannedCards.map((c) => c.id)).toEqual(['card-3']);
    });

    it('excludes individually hidden cards from dueCards, plannedCards and active section stats, and toggles via API', async () => {
        const sectionStore = useSectionStore();
        const cardStore = useCardStore();

        sectionStore.setSections([{ ...sectionA, isHiddenFromReview: false }]);
        const hiddenDueCard: Card = {
            ...card1,
            id: 'card-hidden-new',
            isHiddenFromReview: true,
        };
        const hiddenScheduledCard: Card = {
            ...card2,
            id: 'card-hidden-sched',
            isHiddenFromReview: true,
            repeatInfo: { level: 4, nextRepeat: Date.now() + 86_400_000 },
        };
        const visibleScheduledCard: Card = {
            ...card2,
            id: 'card-visible-sched',
            isHiddenFromReview: false,
            repeatInfo: { level: 3, nextRepeat: Date.now() + 3_600_000 },
        };
        cardStore.setCards([hiddenDueCard, hiddenScheduledCard, visibleScheduledCard]);

        expect(cardStore.dueCards).toEqual([]);
        expect(cardStore.plannedCards.map((c) => c.id)).toEqual(['card-visible-sched']);
        expect(cardStore.getSectionStats('sec-a')).toEqual({
            total: 3,
            newCount: 0,
            overdueCount: 0,
            hiddenCount: 2,
        });

        const updateSpy = vi.spyOn(CardApi, 'updateCard').mockResolvedValueOnce({
            ...visibleScheduledCard,
            isHiddenFromReview: true,
        });
        const updated = await cardStore.toggleCardHidden('card-visible-sched');
        expect(updateSpy).toHaveBeenCalledWith('card-visible-sched', { isHiddenFromReview: true });
        expect(updated?.isHiddenFromReview).toBe(true);
        expect(cardStore.plannedCards).toEqual([]);
    });

    it('flushes pending card and section deletes immediately with keepalive on app background/unload', async () => {
        vi.useFakeTimers();
        try {
            const sectionStore = useSectionStore();
            const cardStore = useCardStore();

            sectionStore.setSections([sectionA, sectionB]);
            cardStore.setCards([card1, card2]);

            const deleteCardSpy = vi.spyOn(CardApi, 'deleteCard').mockResolvedValue(undefined);
            const deleteSectionSpy = vi
                .spyOn(SectionApi, 'deleteSection')
                .mockResolvedValue(undefined);

            cardStore.deleteCardWithUndo('card-1', 5000);
            sectionStore.deleteSectionWithUndo('sec-b', 5000);

            expect(deleteCardSpy).not.toHaveBeenCalled();
            expect(deleteSectionSpy).not.toHaveBeenCalled();

            cardStore.flushPendingDeletes();
            sectionStore.flushPendingDeletes();

            expect(deleteCardSpy).toHaveBeenCalledTimes(1);
            expect(deleteCardSpy).toHaveBeenCalledWith('card-1', { keepalive: true });
            expect(deleteSectionSpy).toHaveBeenCalledTimes(1);
            expect(deleteSectionSpy).toHaveBeenCalledWith('sec-b', { keepalive: true });

            // Advancing timer afterwards must not double-delete
            await vi.advanceTimersByTimeAsync(6000);
            expect(deleteCardSpy).toHaveBeenCalledTimes(1);
            expect(deleteSectionSpy).toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
        }
    });
});
