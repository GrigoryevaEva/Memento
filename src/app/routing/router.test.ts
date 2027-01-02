import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';

import { AuthApi, SectionApi } from '@/api';
import { useAuthStore, useSectionStore } from '@/stores';

import { createAppRouter } from './router';

describe('App router auth & section guards', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        vi.restoreAllMocks();
    });

    it('waits for bootstrap and preserves /plan route on page refresh when authenticated', async () => {
        vi.spyOn(AuthApi, 'me').mockResolvedValueOnce({
            id: 'u1',
            email: 'eva@example.com',
            createdAt: 1_750_000_000_000,
        });
        vi.spyOn(SectionApi, 'getSections').mockResolvedValueOnce({
            sections: [{ id: 's1', name: 'English', color: 'blue' }],
            cards: [],
        });

        const router = createAppRouter(createMemoryHistory());
        await router.push('/plan');
        await router.isReady();

        expect(router.currentRoute.value.path).toBe('/plan');
        expect(useAuthStore().isAuthenticated).toBe(true);
    });

    it('redirects unauthenticated users to /login with redirect query', async () => {
        vi.spyOn(AuthApi, 'me').mockRejectedValueOnce(new Error('Unauthorized'));

        const router = createAppRouter(createMemoryHistory());
        await router.push('/repetition');
        await router.isReady();

        expect(router.currentRoute.value.path).toBe('/login');
        expect(router.currentRoute.value.query.redirect).toBe('/repetition');
    });

    it('redirects to / when opening non-existent section cards route', async () => {
        vi.spyOn(AuthApi, 'me').mockResolvedValueOnce({
            id: 'u1',
            email: 'eva@example.com',
            createdAt: 1_750_000_000_000,
        });
        vi.spyOn(SectionApi, 'getSections').mockResolvedValueOnce({
            sections: [{ id: 's1', name: 'English', color: 'blue' }],
            cards: [],
        });

        const router = createAppRouter(createMemoryHistory());
        await router.push('/sections/missing-id/cards');
        await router.isReady();

        expect(router.currentRoute.value.path).toBe('/');
        expect(useSectionStore().hasSection('s1')).toBe(true);
    });

    it('preserves /profile route when authenticated and redirects guests to /login', async () => {
        vi.spyOn(AuthApi, 'me').mockResolvedValueOnce({
            id: 'u1',
            email: 'eva@example.com',
            createdAt: 1_750_000_000_000,
        });
        vi.spyOn(SectionApi, 'getSections').mockResolvedValueOnce({
            sections: [],
            cards: [],
        });

        const authedRouter = createAppRouter(createMemoryHistory());
        await authedRouter.push('/profile');
        await authedRouter.isReady();
        expect(authedRouter.currentRoute.value.path).toBe('/profile');

        setActivePinia(createPinia());
        vi.spyOn(AuthApi, 'me').mockRejectedValueOnce(new Error('Unauthorized'));

        const guestRouter = createAppRouter(createMemoryHistory());
        await guestRouter.push('/profile');
        await guestRouter.isReady();
        expect(guestRouter.currentRoute.value.path).toBe('/login');
        expect(guestRouter.currentRoute.value.query.redirect).toBe('/profile');
    });
});
