import { apiClient } from './client';
import type {
    NotificationSettingsDTO,
    PushSubscriptionPayloadDTO,
    PushTestResultDTO,
} from './types';

export const NotificationApi = {
    async getSettings(): Promise<NotificationSettingsDTO> {
        return apiClient.get<NotificationSettingsDTO>('/api/notifications/settings');
    },

    async updateSettings(payload: { push_enabled?: boolean }): Promise<NotificationSettingsDTO> {
        return apiClient.patch<NotificationSettingsDTO>('/api/notifications/settings', payload);
    },

    async subscribePush(payload: PushSubscriptionPayloadDTO): Promise<NotificationSettingsDTO> {
        return apiClient.post<NotificationSettingsDTO>(
            '/api/notifications/push/subscribe',
            payload
        );
    },

    async unsubscribePush(endpoint: string): Promise<NotificationSettingsDTO> {
        return apiClient.delete<NotificationSettingsDTO>('/api/notifications/push/subscribe', {
            body: { endpoint },
        });
    },

    async sendTestPush(): Promise<PushTestResultDTO> {
        return apiClient.post<PushTestResultDTO>('/api/notifications/push/test');
    },

    async rotateCalendarToken(): Promise<NotificationSettingsDTO> {
        return apiClient.post<NotificationSettingsDTO>('/api/notifications/calendar/rotate');
    },
};
