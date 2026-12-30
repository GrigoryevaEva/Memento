import type { Card, CreateCardPayload, UpdateCardPayload } from '@/domain';

import { apiClient } from './client';
import { mapCardFromDTO, mapCreateCardToDTO, mapUpdateCardToDTO } from './mappers';
import type { CardDTO } from './types';

export const CardApi = {
    async createCard(payload: CreateCardPayload): Promise<Card> {
        const dto = await apiClient.post<CardDTO>('/api/card', mapCreateCardToDTO(payload));
        return mapCardFromDTO(dto);
    },

    async updateCard(cardId: string, payload: UpdateCardPayload): Promise<Card> {
        const dto = await apiClient.patch<CardDTO>(
            `/api/card/${cardId}`,
            mapUpdateCardToDTO(payload)
        );
        return mapCardFromDTO(dto);
    },

    async deleteCard(cardId: string, options?: { keepalive?: boolean }): Promise<void> {
        await apiClient.delete(`/api/card/${cardId}`, options);
    },
};
