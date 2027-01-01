import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';

import { createAppRouter } from '@/app/routing/router';

import CommandPalette from '@/shared/ui/components/CommandPalette.vue';

import { AuthApi, CardApi, SectionApi } from '@/api';
import type { Card, Section } from '@/domain';
import { useAuthStore, useCardStore, useSectionStore } from '@/stores';

import AuthPage from './Auth/Auth.vue';
import CardsPage from './Cards/Cards.vue';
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
            global: { plugins: [pinia, router], stubs: { Teleport: true } },
        });

        expect(wrapper.text()).toContain('Время повторить 1 карточку');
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

    it('Repetition page advances cleanly on forget without desyncing card UI', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;

        useSectionStore().setSections([demoSection]);
        useCardStore().setCards([dueCard2, dueCard1]);

        const wrapper = mount(RepetitionPage, {
            global: { plugins: [pinia, router] },
        });

        expect(wrapper.text()).toContain('Book');
        // Reveal answer
        await wrapper.find('.rep-actions .btn-outline').trigger('click');
        expect(wrapper.text()).toContain('Книга');

        vi.spyOn(CardApi, 'updateCard').mockResolvedValueOnce({
            ...dueCard2,
            forgetCount: 1,
            repeatInfo: { level: 1, nextRepeat: Date.now() + 1_200_000 },
        });

        // Click "✕ Нужно повторить"
        await wrapper.find('.forget-btn').trigger('click');
        await flushPromises();

        expect(wrapper.text()).toContain('Hello');
        expect(wrapper.text()).not.toContain('Книга');
        expect(wrapper.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('1');
    });

    it('CommandPalette supports keyboard navigation with ArrowDown and Enter', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;
        useAuthStore().user = {
            id: 'u1',
            email: 'test@example.com',
            createdAt: 1_750_000_000_000,
        };
        await router.push('/');
        await router.isReady();

        useSectionStore().setSections([
            demoSection,
            { id: 's2', name: 'Algorithms', color: 'green' },
        ]);
        useCardStore().setCards([dueCard1]);

        const wrapper = mount(CommandPalette, {
            global: { plugins: [pinia, router], stubs: { Teleport: true } },
        });

        await wrapper.vm.open();
        await flushPromises();

        // Initially first section (English) is active; press ArrowDown -> Algorithms (index 1)
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
        await flushPromises();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await flushPromises();

        expect(router.currentRoute.value.path).toBe('/sections/s2/cards');
        wrapper.unmount();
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
        expect(wrapper.text()).toContain('КАЛЕНДАРЬ ПОВТОРЕНИЙ');
    });

    it('Repetition page supports skipping cards, hiding new cards toggle, and capping progress segments at 20', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;

        useSectionStore().setSections([demoSection]);
        const manyCards: Card[] = Array.from({ length: 25 }, (_, i) => ({
            id: `c-many-${i}`,
            sectionId: 's1',
            name: i === 0 ? 'NewCardZero' : `Card-${i}`,
            text: `Text-${i}`,
            createdAt: 1_750_000_000_000 + i,
            forgetCount: 0,
            repeatInfo:
                i === 0 ? { level: 0, nextRepeat: 0 } : { level: 1, nextRepeat: 1_700_000_000_000 },
        }));
        useCardStore().setCards(manyCards);

        const updateSpy = vi.spyOn(CardApi, 'updateCard');

        const wrapper = mount(RepetitionPage, {
            global: { plugins: [pinia, router] },
        });

        // Progress bar caps visible segments at 20 even with 25 due cards
        expect(wrapper.findAll('.bp')).toHaveLength(20);
        expect(wrapper.text()).toContain('NewCardZero');

        // Toggle "Скрыть новые карточки" hides level-0 card immediately
        const toggleCheckbox = wrapper.find('.hide-new-toggle input[type="checkbox"]');
        await toggleCheckbox.setValue(true);
        await flushPromises();
        expect(wrapper.text()).not.toContain('NewCardZero');
        expect(wrapper.text()).toContain('Card-1');

        // Move forward and backward in queue without deleting cards or calling API
        await wrapper.find('.next-card-btn').trigger('click');
        await flushPromises();
        expect(updateSpy).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Card-2');

        await wrapper.find('.prev-card-btn').trigger('click');
        await flushPromises();
        expect(wrapper.text()).toContain('Card-1');
    });

    it('Plan page navigates to section cards with openCard query parameter', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;
        useAuthStore().user = {
            id: 'u1',
            email: 'test@example.com',
            createdAt: 1_750_000_000_000,
        };
        await router.push('/plan');
        await router.isReady();

        useSectionStore().setSections([demoSection]);
        useCardStore().setCards([
            {
                ...dueCard2,
                repeatInfo: { level: 5, nextRepeat: Date.now() + 3 * 86400_000 },
            },
        ]);

        const wrapper = mount(PlanPage, {
            global: { plugins: [pinia, router] },
        });

        await wrapper.find('.plan-strip').trigger('click');
        await flushPromises();

        expect(router.currentRoute.value.path).toBe('/sections/s1/cards');
        expect(router.currentRoute.value.query.openCard).toBe('c2');
    });

    it('Repetition page focuses specific card when opened with cardId query param', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        useAuthStore().isInitialized = true;
        useAuthStore().user = {
            id: 'u1',
            email: 'test@example.com',
            createdAt: 1_750_000_000_000,
        };
        await router.push({ path: '/repetition', query: { cardId: 'c2' } });
        await router.isReady();

        useSectionStore().setSections([demoSection]);
        useCardStore().setCards([dueCard1, dueCard2]);

        const wrapper = mount(RepetitionPage, {
            global: { plugins: [pinia, router] },
        });

        await flushPromises();
        expect(wrapper.text()).toContain('Book');
    });

    it('hides duplicate header create buttons when sections or cards are empty and shows error retry state', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        const authStore = useAuthStore();
        authStore.isInitialized = true;

        const emptySectionsWrapper = mount(SectionsPage, {
            global: { plugins: [pinia, router], stubs: { Teleport: true } },
        });
        expect(emptySectionsWrapper.find('.create-section-btn').exists()).toBe(false);
        expect(emptySectionsWrapper.find('.empty-box').exists()).toBe(true);

        authStore.dataError = 'Не удалось связаться с сервером';
        await flushPromises();
        expect(emptySectionsWrapper.find('.state-card.is-error').exists()).toBe(true);
        expect(emptySectionsWrapper.find('.empty-box').exists()).toBe(false);
        authStore.dataError = null;

        useSectionStore().setSections([demoSection]);
        authStore.user = {
            id: 'u1',
            email: 'test@example.com',
            createdAt: 1_750_000_000_000,
        };
        await router.push('/sections/s1/cards');
        await router.isReady();

        const emptyCardsWrapper = mount(CardsPage, {
            global: { plugins: [pinia, router], stubs: { Teleport: true } },
        });
        expect(emptyCardsWrapper.find('.new-card-btn').exists()).toBe(false);
        expect(emptyCardsWrapper.find('.empty-box').exists()).toBe(true);

        const createCardSpy = vi.spyOn(CardApi, 'createCard').mockResolvedValueOnce({
            ...dueCard2,
            id: 'c-new',
            name: 'Migrated',
            text: 'Content',
            repeatInfo: { level: 5, nextRepeat: Date.now() + 2 * 86_400_000 },
        });

        await emptyCardsWrapper.find('.empty-box button').trigger('click');
        await emptyCardsWrapper.find('#cardName').setValue('Migrated');
        await emptyCardsWrapper.find('#cardText').setValue('Content');
        await emptyCardsWrapper.find('#cardInitialLevel').trigger('click');
        await flushPromises();
        await emptyCardsWrapper.find('.ios-option[data-value="5"]').trigger('click');
        await emptyCardsWrapper.find('form').trigger('submit');
        await flushPromises();

        expect(createCardSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                sectionId: 's1',
                name: 'Migrated',
                text: 'Content',
                repeatInfo: expect.objectContaining({ level: 5 }),
            })
        );
        expect(emptyCardsWrapper.find('.new-card-btn').exists()).toBe(true);
    });

    it('Cards page distributes cards into two independent columns on desktop and preserves expanded state on mobile switch', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        const authStore = useAuthStore();
        authStore.isInitialized = true;
        authStore.user = {
            id: 'u1',
            email: 'test@example.com',
            createdAt: 1_750_000_000_000,
        };

        let isMobileMatches = false;
        const mediaListeners = new Set<(e: MediaQueryListEvent) => void>();
        vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
            matches: query.includes('max-width: 860px') ? isMobileMatches : false,
            media: query,
            onchange: null,
            addListener: (cb: (e: MediaQueryListEvent) => void) => mediaListeners.add(cb),
            removeListener: (cb: (e: MediaQueryListEvent) => void) => mediaListeners.delete(cb),
            addEventListener: (_: string, cb: EventListenerOrEventListenerObject) => {
                if (typeof cb === 'function')
                    mediaListeners.add(cb as (e: MediaQueryListEvent) => void);
            },
            removeEventListener: (_: string, cb: EventListenerOrEventListenerObject) => {
                if (typeof cb === 'function')
                    mediaListeners.delete(cb as (e: MediaQueryListEvent) => void);
            },
            dispatchEvent: () => true,
        }));

        const cards: Card[] = [
            dueCard1,
            dueCard2,
            {
                ...dueCard1,
                id: 'c3',
                name: 'Third',
                text: 'Третья карточка',
            },
            {
                ...dueCard2,
                id: 'c4',
                name: 'Fourth',
                text: 'Длинный текст четвёртой карточки',
            },
        ];

        useSectionStore().setSections([demoSection]);
        useCardStore().setCards(cards);
        await router.push('/sections/s1/cards');
        await router.isReady();

        const wrapper = mount(CardsPage, {
            global: { plugins: [pinia, router], stubs: { Teleport: true } },
        });

        // Desktop: 2 independent columns with parity distribution (01, 03 | 02, 04)
        const columns = wrapper.findAll('.cards-column');
        expect(columns).toHaveLength(2);
        expect(columns[0]!.findAll('.spine-num').map((el) => el.text())).toEqual(['01', '03']);
        expect(columns[1]!.findAll('.spine-num').map((el) => el.text())).toEqual(['02', '04']);

        // Expand card 04 in right column
        const fourthCard = wrapper.find('[data-card-id="c4"]');
        await fourthCard.find('.reveal-toggle-btn').trigger('click');
        await flushPromises();
        expect(wrapper.find('[data-card-id="c4"]').classes()).toContain('expanded');

        // Switch to single-column mobile layout (<= 860px)
        isMobileMatches = true;
        mediaListeners.forEach((cb) =>
            cb({ matches: true, media: '(max-width: 860px)' } as MediaQueryListEvent)
        );
        await flushPromises();

        expect(wrapper.findAll('.cards-column')).toHaveLength(0);
        expect(wrapper.findAll('.spine-num').map((el) => el.text())).toEqual([
            '01',
            '02',
            '03',
            '04',
        ]);
        expect(wrapper.find('[data-card-id="c4"]').classes()).toContain('expanded');
        expect(wrapper.find('[data-card-id="c4"] .type-body').text()).toContain(
            'Длинный текст четвёртой карточки'
        );
    });

    it('toggles individual card hiding on Cards page and blocks hidden card from Repetition', async () => {
        const pinia = createPinia();
        setActivePinia(pinia);
        const router = createAppRouter(createMemoryHistory());
        const authStore = useAuthStore();
        authStore.isInitialized = true;
        authStore.user = {
            id: 'u1',
            email: 'test@example.com',
            createdAt: 1_750_000_000_000,
        };

        useSectionStore().setSections([demoSection]);
        useCardStore().setCards([dueCard1, dueCard2]);

        await router.push('/sections/s1/cards');
        await router.isReady();

        const updateSpy = vi.spyOn(CardApi, 'updateCard').mockResolvedValueOnce({
            ...dueCard1,
            isHiddenFromReview: true,
        });

        const cardsWrapper = mount(CardsPage, {
            global: { plugins: [pinia, router], stubs: { Teleport: true } },
        });
        await flushPromises();

        const firstCard = cardsWrapper.find('[data-card-id="c1"]');
        expect(firstCard.find('.review-jump-btn').exists()).toBe(true);

        await firstCard.find('button[aria-label="Скрыть карточку от повторения"]').trigger('click');
        await flushPromises();

        expect(updateSpy).toHaveBeenCalledWith('c1', { isHiddenFromReview: true });
        expect(firstCard.classes()).toContain('is-hidden-review');
        expect(firstCard.text()).toContain('Скрыта от повторения');
        expect(firstCard.find('.review-jump-btn').exists()).toBe(false);
        expect(cardsWrapper.find('.hero-pills').text()).toContain('Скрыто: 1');

        // Direct link to Repetition for hidden card c1 must NOT focus c1
        await router.push({ path: '/repetition', query: { cardId: 'c1' } });
        await router.isReady();
        const repWrapper = mount(RepetitionPage, {
            global: { plugins: [pinia, router] },
        });
        await flushPromises();
        expect(repWrapper.text()).toContain('Book');
        expect(repWrapper.text()).not.toContain('Apple');
    });
});
