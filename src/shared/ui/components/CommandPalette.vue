<script setup lang="ts">
    import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
    import { useRouter } from 'vue-router';

    import { CARDS_PATH } from '@/app/routing/constants';

    import SpringyInput from '@/shared/ui/components/SpringyInput.vue';

    import { type Card, LAST_LEVEL, type Section } from '@/domain';
    import { useAuthStore, useCardStore, useSectionStore } from '@/stores';

    type PaletteItem = { type: 'section'; section: Section } | { type: 'card'; card: Card };

    const router = useRouter();
    const authStore = useAuthStore();
    const sectionStore = useSectionStore();
    const cardStore = useCardStore();

    const isInitialLoading = computed(
        () => authStore.isLoadingData && sectionStore.isEmpty && cardStore.isEmpty
    );
    const hasInitialError = computed(
        () => Boolean(authStore.dataError) && sectionStore.isEmpty && cardStore.isEmpty
    );

    const isOpen = ref(false);
    const isBackdropVisible = ref(false);
    const resultsVisible = ref(false);
    const query = ref('');
    const activeIndex = ref(0);

    const modalRef = ref<HTMLElement | null>(null);
    const inputRef = ref<InstanceType<typeof SpringyInput> | null>(null);
    const resultsRef = ref<HTMLElement | null>(null);
    let activeTriggerEl: HTMLElement | null = null;

    const normalizedQuery = computed(() => query.value.trim().toLowerCase());

    const matchedSections = computed(() => {
        const term = normalizedQuery.value;
        return sectionStore.sections
            .filter((section) => !term || section.name.toLowerCase().includes(term))
            .slice(0, 5);
    });

    const matchedCards = computed(() => {
        const term = normalizedQuery.value;
        return cardStore.cards
            .filter(
                (card) =>
                    !term ||
                    card.name.toLowerCase().includes(term) ||
                    card.text.toLowerCase().includes(term)
            )
            .slice(0, 6);
    });

    const selectableItems = computed<PaletteItem[]>(() => [
        ...matchedSections.value.map((section): PaletteItem => ({ type: 'section', section })),
        ...matchedCards.value.map((card): PaletteItem => ({ type: 'card', card })),
    ]);

    watch(query, () => {
        activeIndex.value = 0;
    });

    watch(
        () => selectableItems.value.length,
        (length) => {
            if (length === 0) {
                activeIndex.value = 0;
            } else if (activeIndex.value >= length) {
                activeIndex.value = length - 1;
            }
        }
    );

    const scrollActiveItemIntoView = () => {
        void nextTick(() => {
            const activeEl = resultsRef.value?.querySelector<HTMLElement>('.cmd-item.active');
            if (activeEl && typeof activeEl.scrollIntoView === 'function') {
                activeEl.scrollIntoView({ block: 'nearest' });
            }
        });
    };

    const getSectionName = (sectionId: string) =>
        sectionStore.getSectionById(sectionId)?.name ?? 'Раздел';

    const getCardStatusPill = (card: Card) => {
        if (cardStore.isCardHidden(card)) {
            return { cls: 'muted-pill', label: 'Скрыта' };
        }
        const status = cardStore.getCardStatus(card);
        if (status === 'overdue') return { cls: 'overdue', label: 'Просрочено' };
        if (status === 'ready') {
            return {
                cls: 'ready',
                label: card.repeatInfo.level === 0 ? 'Новая' : 'К повторению',
            };
        }
        return { cls: 'ok', label: 'По плану' };
    };

    const resolveTrigger = (trigger?: HTMLElement | null): HTMLElement | null => {
        if (trigger) return trigger;
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
        const id = isMobile ? 'mobileSearchTrigger' : 'searchTrigger';
        return document.getElementById(id);
    };

    const open = async (trigger?: HTMLElement | null) => {
        if (isOpen.value) return;
        isOpen.value = true;
        query.value = '';
        activeIndex.value = 0;
        resultsVisible.value = true;
        activeTriggerEl = resolveTrigger(trigger);

        const fromRect = activeTriggerEl?.getBoundingClientRect() ?? null;
        await nextTick();

        inputRef.value?.focus();

        const modal = modalRef.value;
        if (activeTriggerEl) {
            activeTriggerEl.classList.add('morphed-out');
        }

        requestAnimationFrame(() => {
            isBackdropVisible.value = true;
        });

        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (!prefersReducedMotion && modal && fromRect && typeof modal.animate === 'function') {
            const toRect = modal.getBoundingClientRect();
            const dx = fromRect.left - toRect.left;
            const dy = fromRect.top - toRect.top;
            const sx = Math.max(0.24, fromRect.width / Math.max(1, toRect.width));
            const sy = Math.max(0.18, fromRect.height / Math.max(1, toRect.height));

            const anim = modal.animate(
                [
                    {
                        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
                        borderRadius: '18px',
                        opacity: 0.7,
                    },
                    {
                        transform: 'translate3d(0, 0, 0) scale(1, 1)',
                        borderRadius: '18px',
                        opacity: 1,
                    },
                ],
                {
                    duration: 280,
                    easing: 'cubic-bezier(0.22, 1.15, 0.36, 1)',
                    fill: 'forwards',
                }
            );
            anim.onfinish = () => {
                inputRef.value?.focus();
            };
        }
    };

    const close = () => {
        if (!isOpen.value) return;
        const modal = modalRef.value;
        const trigger = activeTriggerEl;
        resultsVisible.value = false;
        isBackdropVisible.value = false;

        const finishClose = () => {
            isOpen.value = false;
            trigger?.classList.remove('morphed-out');
            activeTriggerEl = null;
            if (modal && typeof modal.getAnimations === 'function') {
                modal.getAnimations().forEach((a) => a.cancel());
            }
        };

        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (!prefersReducedMotion && modal && trigger && typeof modal.animate === 'function') {
            const fromRect = trigger.getBoundingClientRect();
            const toRect = modal.getBoundingClientRect();
            const dx = fromRect.left - toRect.left;
            const dy = fromRect.top - toRect.top;
            const sx = Math.max(0.24, fromRect.width / Math.max(1, toRect.width));
            const sy = Math.max(0.18, fromRect.height / Math.max(1, toRect.height));

            const anim = modal.animate(
                [
                    {
                        transform: 'translate3d(0, 0, 0) scale(1, 1)',
                        borderRadius: '18px',
                        opacity: 1,
                    },
                    {
                        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
                        borderRadius: '18px',
                        opacity: 0.25,
                    },
                ],
                {
                    duration: 200,
                    easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
                    fill: 'forwards',
                }
            );
            anim.onfinish = finishClose;
        } else {
            finishClose();
        }
    };

    const handleSelectSection = (sectionId: string) => {
        close();
        void router.push(CARDS_PATH(sectionId));
    };

    const handleSelectCard = (card: Card) => {
        close();
        void router.push({
            path: CARDS_PATH(card.sectionId),
            query: { openCard: card.id },
        });
    };

    const activateSelectedItem = () => {
        const item = selectableItems.value[activeIndex.value];
        if (!item) return;
        if (item.type === 'section') {
            handleSelectSection(item.section.id);
        } else {
            handleSelectCard(item.card);
        }
    };

    const handleKeydown = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            if (isOpen.value) {
                close();
            } else {
                void open();
            }
            return;
        }

        if (!isOpen.value) return;

        if (e.key === 'Escape') {
            e.preventDefault();
            close();
            return;
        }

        const total = selectableItems.value.length;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (total > 0) {
                activeIndex.value = (activeIndex.value + 1) % total;
                scrollActiveItemIntoView();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (total > 0) {
                activeIndex.value = (activeIndex.value - 1 + total) % total;
                scrollActiveItemIntoView();
            }
        } else if (e.key === 'Enter') {
            if (total > 0) {
                e.preventDefault();
                activateSelectedItem();
            }
        }
    };

    onMounted(() => {
        window.addEventListener('keydown', handleKeydown);
    });

    onBeforeUnmount(() => {
        window.removeEventListener('keydown', handleKeydown);
    });

    defineExpose({ open, close });
</script>

<template>
    <Teleport to="body">
        <div
            v-if="isOpen"
            class="cmd-backdrop"
            :class="{ visible: isBackdropVisible }"
            role="dialog"
            aria-modal="true"
            aria-label="Быстрый поиск"
            @click.self="close"
        >
            <div
                ref="modalRef"
                class="cmd-modal"
            >
                <div class="cmd-input-row">
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.5"
                        aria-hidden="true"
                    >
                        <circle
                            cx="11"
                            cy="11"
                            r="7"
                        />
                        <path d="m20 20-3.5-3.5" />
                    </svg>
                    <SpringyInput
                        ref="inputRef"
                        v-model="query"
                        type="text"
                        variant="bare"
                        placeholder="Найти раздел или карточку по названию и тексту…"
                    />
                    <button
                        type="button"
                        class="btn-outline cmd-esc"
                        @click="close"
                    >
                        ESC
                    </button>
                </div>

                <div
                    ref="resultsRef"
                    class="cmd-results"
                    :class="{ shown: resultsVisible }"
                    role="listbox"
                >
                    <div
                        v-if="isInitialLoading"
                        class="cmd-empty"
                    >
                        Загружаем разделы и карточки…
                    </div>

                    <div
                        v-else-if="hasInitialError"
                        class="cmd-error-state"
                        role="alert"
                    >
                        <p>{{ authStore.dataError }}</p>
                        <button
                            type="button"
                            class="btn-outline cmd-retry-btn"
                            :disabled="authStore.isLoadingData"
                            @click="authStore.loadUserData()"
                        >
                            Повторить
                        </button>
                    </div>

                    <template v-else>
                        <template v-if="matchedSections.length">
                            <div class="cmd-group-label">
                                Разделы ({{ matchedSections.length }})
                            </div>
                            <button
                                v-for="(section, idx) in matchedSections"
                                :key="section.id"
                                type="button"
                                role="option"
                                class="cmd-item"
                                :class="{ active: activeIndex === idx }"
                                :aria-selected="activeIndex === idx"
                                @mouseenter="activeIndex = idx"
                                @click="handleSelectSection(section.id)"
                            >
                                <div class="cmd-item-info">
                                    <strong>{{ section.name }}</strong>
                                    <small>
                                        Карточек: {{ cardStore.getSectionStats(section.id).total }}
                                    </small>
                                </div>
                                <span
                                    v-if="section.isHiddenFromReview"
                                    class="pill muted-pill"
                                >
                                    Скрыт
                                </span>
                                <span
                                    v-else-if="cardStore.getSectionStats(section.id).overdueCount"
                                    class="pill overdue"
                                >
                                    Просрочено:
                                    {{ cardStore.getSectionStats(section.id).overdueCount }}
                                </span>
                            </button>
                        </template>

                        <template v-if="matchedCards.length">
                            <div class="cmd-group-label">Карточки ({{ matchedCards.length }})</div>
                            <button
                                v-for="(card, idx) in matchedCards"
                                :key="card.id"
                                type="button"
                                role="option"
                                class="cmd-item"
                                :class="{ active: activeIndex === matchedSections.length + idx }"
                                :aria-selected="activeIndex === matchedSections.length + idx"
                                @mouseenter="activeIndex = matchedSections.length + idx"
                                @click="handleSelectCard(card)"
                            >
                                <div class="cmd-item-info">
                                    <strong>{{ card.name }}</strong>
                                    <small>
                                        {{ getSectionName(card.sectionId) }} · Этап
                                        {{ card.repeatInfo.level }}/{{ LAST_LEVEL }}
                                    </small>
                                </div>
                                <span
                                    class="pill"
                                    :class="getCardStatusPill(card).cls"
                                >
                                    {{ getCardStatusPill(card).label }}
                                </span>
                            </button>
                        </template>

                        <div
                            v-if="!matchedSections.length && !matchedCards.length"
                            class="cmd-empty"
                        >
                            {{
                                normalizedQuery
                                    ? `Ничего не найдено по запросу «${query}»`
                                    : 'Пока нет разделов и карточек'
                            }}
                        </div>
                    </template>
                </div>
            </div>
        </div>
    </Teleport>
</template>

<style scoped lang="scss">
    .cmd-backdrop {
        position: fixed;
        inset: 0;
        z-index: 500;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding: 11vh 16px 24px;
        background: rgb(10 12 16 / 0%);
        backdrop-filter: blur(0);
        transition:
            background-color 0.34s ease,
            backdrop-filter 0.34s ease;

        &.visible {
            background: rgb(10 12 16 / 58%);
            backdrop-filter: blur(10px);
        }
    }

    .cmd-modal {
        width: min(640px, 100%);
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: 18px;
        box-shadow: 10px 10px 0 var(--shadow);
        overflow: hidden;
        transform-origin: top left;
        will-change: transform, border-radius, opacity;
    }

    .cmd-input-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 16px 20px;
        border-bottom: 2px solid var(--border);

        input {
            flex: 1;
            min-width: 0;
            color: var(--ink);
            font-family: var(--sans);
            font-size: 1rem;
            font-weight: 500;
            background: transparent;
            border: none;
            outline: none;
        }
    }

    .cmd-esc {
        padding: 4px 9px;
        font-size: 0.68rem;
    }

    .cmd-results {
        max-height: 360px;
        padding: 10px;
        opacity: 0;
        transition: opacity 0.22s ease;
        overflow-y: auto;

        &.shown {
            opacity: 1;
        }
    }

    .cmd-group-label {
        padding: 8px 10px 4px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .cmd-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        width: 100%;
        padding: 11px 12px;
        color: var(--ink);
        text-align: left;
        border-radius: 10px;
        transition:
            background-color 0.14s ease,
            transform 0.14s ease;
        cursor: pointer;

        &.active {
            background: var(--canvas);
            box-shadow: inset 3px 0 0 var(--accent-3);
            transform: translateX(3px);
        }

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                background: var(--canvas);
                box-shadow: inset 3px 0 0 var(--accent-3);
                transform: translateX(3px);
            }
        }
    }

    .cmd-item-info {
        min-width: 0;

        strong {
            display: block;
            font-size: 0.92rem;
            font-weight: 600;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        small {
            color: var(--muted);
            font-family: var(--mono);
            font-size: 0.7rem;
        }
    }

    .cmd-empty {
        padding: 26px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.78rem;
        text-align: center;
    }

    .cmd-error-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 24px 16px;
        color: var(--muted);
        font-size: 0.84rem;
        text-align: center;
    }

    .cmd-retry-btn {
        padding: 7px 14px;
        font-size: 0.76rem;
    }

    .muted-pill {
        color: var(--muted);
        border-style: dashed;
    }
</style>
