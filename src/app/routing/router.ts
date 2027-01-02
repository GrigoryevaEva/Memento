import Auth from '@pages/Auth/Auth.vue';
import Cards from '@pages/Cards/Cards.vue';
import Plan from '@pages/Plan/Plan.vue';
import Profile from '@pages/Profile/Profile.vue';
import Repetition from '@pages/Repetition/Repetition.vue';
import Sections from '@pages/Sections/Sections.vue';

import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

import { useAuthStore, useSectionStore } from '@/stores';

import { AUTH_PATH, HOME_PATH, PLAN_PATH, PROFILE_PATH, REPETITION_PATH } from './constants';

export const routes: RouteRecordRaw[] = [
    {
        path: HOME_PATH,
        name: 'sections',
        component: Sections,
        meta: { requiresAuth: true },
    },
    {
        path: AUTH_PATH,
        name: 'login',
        component: Auth,
        meta: { requiresAuth: false, guestOnly: true },
    },
    {
        path: '/sections/:id/cards',
        name: 'cards',
        component: Cards,
        meta: { requiresAuth: true, requiresSection: true },
    },
    {
        path: REPETITION_PATH,
        name: 'repetition',
        component: Repetition,
        meta: { requiresAuth: true },
    },
    {
        path: PLAN_PATH,
        name: 'plan',
        component: Plan,
        meta: { requiresAuth: true },
    },
    {
        path: PROFILE_PATH,
        name: 'profile',
        component: Profile,
        meta: { requiresAuth: true },
    },
    {
        path: '/:pathMatch(.*)*',
        redirect: HOME_PATH,
    },
];

export function createAppRouter(history = createWebHistory()) {
    const router = createRouter({
        history,
        routes,
        scrollBehavior() {
            return { top: 0 };
        },
    });

    router.beforeEach(async (to) => {
        const authStore = useAuthStore();

        if (!authStore.isInitialized) {
            await authStore.bootstrap();
        }

        if (to.meta.requiresAuth && !authStore.isAuthenticated) {
            return {
                path: AUTH_PATH,
                query: to.fullPath !== HOME_PATH ? { redirect: to.fullPath } : undefined,
            };
        }

        if (to.meta.guestOnly && authStore.isAuthenticated) {
            return { path: HOME_PATH };
        }

        if (to.meta.requiresSection) {
            const sectionId = to.params.id;
            const sectionStore = useSectionStore();
            if (typeof sectionId !== 'string' || !sectionStore.hasSection(sectionId)) {
                return { path: HOME_PATH };
            }
        }

        return true;
    });

    return router;
}

const router = createAppRouter();

export default router;
