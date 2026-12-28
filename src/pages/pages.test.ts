import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';

import { createAppRouter } from '@/app/routing/router';

import { AuthApi, CardApi, SectionApi } from '@/api';
import type { Card, Section } from '@/domain';
import { useAuthStore, useCardStore, useSectionStore } from '@/stores';

import AuthPage from './Auth/Auth.vue';
import PlanPage from './Plan/Plan.vue';
import RepetitionPage from './Repetition/Repetition.vue';
import SectionsPage from './Sections/Sections.vue';

const demoSection: Section = { id: 's1', name: 'English', color: 'blue' };
const dueCard1: Card = {
    id: 'c1',
    sectionId: 's1',
    name: 'Hello',
    text: 'Привет',
    createdAt: 1_750_000_000_000,
    forgetCount: 0,
    repeatInfo: { level: 0, nextRepeat: 0 },
};
const dueCard2: Card = {
    id: 'c2',
    sectionId: 's1',
    name: 'Book',
    text: 'Книга',
    createdAt: 1_750_000_000_000,
    forgetCount: 0,
    repeatInfo: { level: 1, nextRepeat: 1_700_000_000_000 },
};

describe('Page components', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        vi.restoreAllMocks();
    });

    it('Auth page renders corrected Russian label and displays validation & API errors', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;
        await router.push('/login');
        await router.isReady();

        const wrapper = mount(AuthPage, {
            global: { plugins: [pinia, router] },
        });

        const registerTab = wrapper.findAll('[role="tab"]')[1];
        expect(registerTab).toBeDefined();
        await registerTab!.trigger('click');
        expect(wrapper.text()).toContain('Зарегистрироваться');
        expect(wrapper.text()).not.toContain('Зарегестрирвоаться');

        await wrapper.find('#login').setValue('eva@test.ru');
        await wrapper.find('#password').setValue('123');
        await wrapper.find('form').trigger('submit');
        expect(wrapper.find('[role="alert"]').text()).toContain('минимум 5 символов');

        vi.spyOn(AuthApi, 'register').mockRejectedValueOnce(new Error('fail'));
        await wrapper.find('#password').setValue('123456');
        await wrapper.find('form').trigger('submit');
        await flushPromises();
        expect(wrapper.find('[role="alert"]').text()).toContain('Не удалось зарегистрироваться');
    });

    it('Sections page updates counters reactively and updates modal form when switching edited section', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;

        const sectionStore = useSectionStore();
        const cardStore = useCardStore();
        sectionStore.setSections([demoSection, { id: 's2', name: 'Poetry', color: 'pink' }]);
        cardStore.setCards([dueCard1]);

        const wrapper = mount(SectionsPage, {
            global: { plugins: [pinia, router] },
        });

        expect(wrapper.text()).toContain('Время повторить!');
        expect(wrapper.text()).toContain('Новые: 1');

        cardStore.setCards([dueCard1, dueCard2]);
        await flushPromises();
        expect(wrapper.text()).toContain('Просрочено: 1');

        const editButtons = wrapper.findAll('button[aria-label="Редактировать"]');
        await editButtons[0]!.trigger('click');
        expect((wrapper.find('#sectionName').element as HTMLInputElement).value).toBe('English');

        await editButtons[1]!.trigger('click');
        expect((wrapper.find('#sectionName').element as HTMLInputElement).value).toBe('Poetry');

        vi.spyOn(SectionApi, 'updateSection').mockResolvedValueOnce({
            id: 's2',
            name: 'Poetry Updated',
            color: 'pink',
        });
        await wrapper.find('#sectionName').setValue('Poetry Updated');
        await wrapper.find('form').trigger('submit');
        await flushPromises();
        expect(sectionStore.getSectionById('s2')?.name).toBe('Poetry Updated');
    });

    it('Repetition page tracks queue progress accurately across remember and forget', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;

        useSectionStore().setSections([demoSection]);
        useCardStore().setCards([dueCard1, dueCard2]);

        const wrapper = mount(RepetitionPage, {
            global: { plugins: [pinia, router] },
        });

        expect(wrapper.text()).toContain('Hello');
        expect(wrapper.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('0');
        expect(wrapper.find('[role="progressbar"]').attributes('aria-valuemax')).toBe('2');

        vi.spyOn(CardApi, 'updateCard').mockResolvedValueOnce({
            ...dueCard1,
            repeatInfo: { level: 1, nextRepeat: Date.now() + 1_200_000 },
        });

        await wrapper.find('.completeButton').trigger('click');
        await flushPromises();

        expect(wrapper.text()).toContain('Book');
        expect(wrapper.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('1');
    });

    it('Plan page renders planned cards with Russian relative time and weekday', () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;

        useSectionStore().setSections([demoSection]);
        useCardStore().setCards([
            dueCard1,
            {
                ...dueCard2,
                repeatInfo: { level: 5, nextRepeat: Date.now() + 3 * 86400_000 },
            },
        ]);

        const wrapper = mount(PlanPage, {
            global: { plugins: [pinia, router] },
        });

        expect(wrapper.text()).toContain('Book');
        expect(wrapper.text()).not.toContain('Hello');
        expect(wrapper.text()).toContain('через');
    });
});
