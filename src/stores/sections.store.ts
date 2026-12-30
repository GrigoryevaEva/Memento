import Logger from 'js-logger';

import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { ApiError, SectionApi } from '@/api';
import type { Card, CreateSectionPayload, Section, UpdateSectionPayload } from '@/domain';

import { useCardStore } from './cards.store';
import { useNotificationStore } from './notifications.store';

const ORDER_STORAGE_KEY = 'memento-section-order';

function readSavedOrder(): string[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(ORDER_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed)
            ? parsed.filter((id): id is string => typeof id === 'string')
            : [];
    } catch {
        return [];
    }
}

function writeSavedOrder(ids: string[]) {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(ids));
    } catch {
        // ignore storage errors
    }
}

function applySavedOrder(list: Section[]): Section[] {
    const saved = readSavedOrder();
    if (!saved.length) return [...list];

    const orderMap = new Map<string, number>();
    saved.forEach((id, index) => orderMap.set(id, index));

    const known: Section[] = [];
    const unknown: Section[] = [];

    for (const section of list) {
        if (orderMap.has(section.id)) {
            known.push(section);
        } else {
            unknown.push(section);
        }
    }

    known.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
    return [...unknown, ...known];
}

export const useSectionStore = defineStore('sections', () => {
    const sections = ref<Section[]>([]);
    const isSubmitting = ref(false);

    const isEmpty = computed(() => sections.value.length === 0);

    const hiddenSectionIds = computed(
        () => new Set(sections.value.filter((s) => s.isHiddenFromReview).map((s) => s.id))
    );

    const isSectionHidden = (sectionId: string): boolean => {
        return hiddenSectionIds.value.has(sectionId);
    };

    const toggleSectionHidden = async (sectionId: string): Promise<Section | null> => {
        const section = getSectionById(sectionId);
        if (!section) return null;
        return updateSection(sectionId, {
            isHiddenFromReview: !section.isHiddenFromReview,
        });
    };

    const persistCurrentOrder = () => {
        writeSavedOrder(sections.value.map((s) => s.id));
    };

    const getSectionById = (sectionId: string): Section | undefined => {
        return sections.value.find((section) => section.id === sectionId);
    };

    const hasSection = (sectionId: string): boolean => {
        return sections.value.some((section) => section.id === sectionId);
    };

    const setSections = (newSections: Section[]) => {
        sections.value = applySavedOrder(newSections);
    };

    const reorderSections = (fromIndex: number, toIndex: number) => {
        if (
            fromIndex === toIndex ||
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= sections.value.length ||
            toIndex >= sections.value.length
        ) {
            return;
        }
        const next = [...sections.value];
        const [moved] = next.splice(fromIndex, 1);
        if (!moved) return;
        next.splice(toIndex, 0, moved);
        sections.value = next;
        persistCurrentOrder();
    };

    const createSection = async (payload: CreateSectionPayload): Promise<Section | null> => {
        const notifications = useNotificationStore();
        isSubmitting.value = true;
        try {
            const created = await SectionApi.createSection(payload);
            sections.value.unshift(created);
            persistCurrentOrder();
            return created;
        } catch (error) {
            const message = error instanceof ApiError ? error.message : 'Не удалось создать раздел';
            Logger.error('createSection failed:', message);
            notifications.notifyError(message);
            return null;
        } finally {
            isSubmitting.value = false;
        }
    };

    const updateSection = async (
        sectionId: string,
        payload: UpdateSectionPayload
    ): Promise<Section | null> => {
        const index = sections.value.findIndex((section) => section.id === sectionId);
        if (index === -1) {
            Logger.error(`Section ${sectionId} does not exist`);
            return null;
        }

        const notifications = useNotificationStore();
        isSubmitting.value = true;
        try {
            const updated = await SectionApi.updateSection(sectionId, payload);
            sections.value[index] = updated;
            return updated;
        } catch (error) {
            const message =
                error instanceof ApiError ? error.message : 'Не удалось обновить раздел';
            Logger.error('updateSection failed:', message);
            notifications.notifyError(message);
            return null;
        } finally {
            isSubmitting.value = false;
        }
    };

    const deleteSection = async (sectionId: string): Promise<boolean> => {
        const index = sections.value.findIndex((section) => section.id === sectionId);
        if (index === -1) {
            Logger.error(`Section ${sectionId} does not exist`);
            return false;
        }

        const notifications = useNotificationStore();
        isSubmitting.value = true;
        try {
            await SectionApi.deleteSection(sectionId);
            sections.value.splice(index, 1);
            persistCurrentOrder();
            useCardStore().removeCardsBySection(sectionId);
            return true;
        } catch (error) {
            const message = error instanceof ApiError ? error.message : 'Не удалось удалить раздел';
            Logger.error('deleteSection failed:', message);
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

    const restoreSection = (section: Section, originalIndex: number, cards: Card[]) => {
        if (!sections.value.some((s) => s.id === section.id)) {
            const insertAt = Math.min(Math.max(0, originalIndex), sections.value.length);
            sections.value.splice(insertAt, 0, section);
            persistCurrentOrder();
        }
        if (cards.length > 0) {
            useCardStore().restoreCards(cards);
        }
    };

    const deleteSectionWithUndo = (sectionId: string, delayMs = 5000): boolean => {
        const index = sections.value.findIndex((section) => section.id === sectionId);
        if (index === -1) {
            Logger.error(`Section ${sectionId} does not exist`);
            return false;
        }

        const removedSection = sections.value[index]!;
        sections.value.splice(index, 1);
        persistCurrentOrder();
        const removedCards = useCardStore().removeCardsBySection(sectionId);

        const existingEntry = pendingDeletes.get(sectionId);
        if (existingEntry) {
            clearTimeout(existingEntry.timer);
        }

        const notifications = useNotificationStore();

        const commitDelete = async (keepalive = false) => {
            if (!pendingDeletes.has(sectionId)) return;
            pendingDeletes.delete(sectionId);
            try {
                if (keepalive) {
                    await SectionApi.deleteSection(sectionId, { keepalive: true });
                } else {
                    await SectionApi.deleteSection(sectionId);
                }
            } catch (error) {
                const message =
                    error instanceof ApiError ? error.message : 'Не удалось удалить раздел';
                Logger.error('deleteSection failed:', message);
                restoreSection(removedSection, index, removedCards);
                notifications.notifyError(message);
            }
        };

        const timer = setTimeout(() => {
            void commitDelete(false);
        }, delayMs);
        pendingDeletes.set(sectionId, { timer, commit: commitDelete });

        notifications.push('info', `Раздел «${removedSection.name}» удалён`, delayMs, {
            actionLabel: 'Отменить',
            onAction: () => {
                const activeEntry = pendingDeletes.get(sectionId);
                if (activeEntry) {
                    clearTimeout(activeEntry.timer);
                    pendingDeletes.delete(sectionId);
                    restoreSection(removedSection, index, removedCards);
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

    const reset = () => {
        pendingDeletes.forEach((entry) => clearTimeout(entry.timer));
        pendingDeletes.clear();
        sections.value = [];
        isSubmitting.value = false;
    };

    return {
        sections,
        isEmpty,
        isSubmitting,
        hiddenSectionIds,
        isSectionHidden,
        toggleSectionHidden,
        getSectionById,
        hasSection,
        setSections,
        reorderSections,
        createSection,
        updateSection,
        deleteSection,
        deleteSectionWithUndo,
        flushPendingDeletes,
        reset,
    };
});
