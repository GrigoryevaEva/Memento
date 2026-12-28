import type { Card, CreateSectionPayload, Section, UpdateSectionPayload } from '@/domain';

import { apiClient } from './client';
import { mapSectionFromDTO, mapSectionsWithCardsFromDTO } from './mappers';
import type { SectionDTO } from './types';

export const SectionApi = {
    async getSections(): Promise<{ sections: Section[]; cards: Card[] }> {
        const dtos = await apiClient.get<SectionDTO[]>('/api/section');
        return mapSectionsWithCardsFromDTO(dtos);
    },

    async createSection(payload: CreateSectionPayload): Promise<Section> {
        const dto = await apiClient.post<SectionDTO>('/api/section', payload);
        return mapSectionFromDTO(dto);
    },

    async updateSection(sectionId: string, payload: UpdateSectionPayload): Promise<Section> {
        const dto = await apiClient.patch<SectionDTO>(`/api/section/${sectionId}`, payload);
        return mapSectionFromDTO(dto);
    },

    async deleteSection(sectionId: string): Promise<void> {
        await apiClient.delete(`/api/section/${sectionId}`);
    },
};
