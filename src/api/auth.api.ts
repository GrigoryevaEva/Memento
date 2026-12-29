import type { AuthCredentials, ThemePreference, User } from '@/domain';

import { apiClient } from './client';
import { mapUserFromDTO } from './mappers';
import type { DemoUserDTO, UserDTO } from './types';

export const AuthApi = {
    async login(payload: AuthCredentials): Promise<User> {
        const dto = await apiClient.post<UserDTO>('/api/auth/login', payload, {
            skipUnauthorizedHandler: true,
        });
        return mapUserFromDTO(dto);
    },

    async register(payload: AuthCredentials): Promise<User> {
        const dto = await apiClient.post<UserDTO>('/api/auth/register', payload, {
            skipUnauthorizedHandler: true,
        });
        return mapUserFromDTO(dto);
    },

    async logout(): Promise<void> {
        await apiClient.post('/api/auth/logout', undefined, {
            skipUnauthorizedHandler: true,
        });
    },

    async me(): Promise<User> {
        const dto = await apiClient.get<UserDTO>('/api/auth/me', {
            skipUnauthorizedHandler: true,
        });
        return mapUserFromDTO(dto);
    },

    async updateTheme(theme: ThemePreference): Promise<User> {
        const dto = await apiClient.patch<UserDTO>('/api/auth/me', { theme });
        return mapUserFromDTO(dto);
    },

    async createDemoAccount(): Promise<DemoUserDTO> {
        return apiClient.post<DemoUserDTO>('/api/auth/demo', undefined, {
            skipUnauthorizedHandler: true,
        });
    },
};
