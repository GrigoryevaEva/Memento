import Logger from 'js-logger';

import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { ApiError, SectionApi } from '@/api';
import type { CreateSectionPayload, Section, UpdateSectionPayload } from '@/domain';

import { useCardStore } from './cards.store';
import { useNotificationStore } from './notifications.store';

export const useSectionStore = defineStore('sections', () => {
    const sections = ref<Section[]>([]);
    const isSubmitting = ref(false);

    const isEmpty = computed(() => sections.value.length === 0);

    const getSectionById = (sectionId: string): Section | undefined => {
        return sections.value.find((section) => section.id === sectionId);
    };

    const hasSection = (sectionId: string): boolean => {
        return sections.value.some((section) => section.id === sectionId);
    };

    const setSections = (newSections: Section[]) => {
        sections.value = newSections;
    };

    const createSection = async (payload: CreateSectionPayload): Promise<Section | null> => {
        const notifications = useNotificationStore();
        isSubmitting.value = true;
        try {
            const created = await SectionApi.createSection(payload);
            sections.value.unshift(created);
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

    const reset = () => {
        sections.value = [];
        isSubmitting.value = false;
    };

    return {
        sections,
        isEmpty,
        isSubmitting,
        getSectionById,
        hasSection,
        setSections,
        createSection,
        updateSection,
        deleteSection,
        reset,
    };
});
