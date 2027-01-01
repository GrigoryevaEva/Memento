<script setup lang="ts">
    import { computed, nextTick, onMounted, ref, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import { useMediaQuery } from '@vueuse/core';

    import { HOME_PATH } from '@/app/routing/constants';

    import DataStateCard from '@/shared/ui/components/DataStateCard.vue';

    import { useModalController } from '@/composables';
    import { type Card, getCardProgressPercent } from '@/domain';
    import { useAuthStore, useCardStore, useSectionStore } from '@/stores';

    import CardItem from './components/Card.vue';
    import Modal from './components/Modal.vue';

    const route = useRoute();
    const router = useRouter();

    const authStore = useAuthStore();
    const sectionStore = useSectionStore();
    const cardStore = useCardStore();

    const sectionId = computed(() => String(route.params.id ?? ''));
    const section = computed(() => sectionStore.getSectionById(sectionId.value));
    const sectionIndex = computed(() => {
        const idx = sectionStore.sections.findIndex((s) => s.id === sectionId.value);
        return idx >= 0 ? String(idx + 1).padStart(2, '0') : '01';
    });
    const sectionCards = computed(() => cardStore.getCardsBySection(sectionId.value));
    const sectionStats = computed(() => cardStore.getSectionStats(sectionId.value));
    const scheduledCount = computed(
        () =>
            sectionCards.value.filter(
                (card) => !card.isHiddenFromReview && cardStore.getCardStatus(card) === 'scheduled'
            ).length
    );
    const sectionMasteryPercent = computed(() => {
        if (!sectionCards.value.length) return 0;
        const sum = sectionCards.value.reduce((acc, card) => acc + getCardProgressPercent(card), 0);
        return Math.round(sum / sectionCards.value.length);
    });
    const isInitialLoading = computed(
        () => authStore.isLoadingData && sectionStore.isEmpty && cardStore.isEmpty
    );
    const hasInitialError = computed(
        () => Boolean(authStore.dataError) && sectionStore.isEmpty && cardStore.isEmpty
    );
    const showHeaderCreateBtn = computed(
        () =>
            !isInitialLoading.value &&
            !hasInitialError.value &&
            Boolean(section.value) &&
            sectionCards.value.length > 0
    );
    const openCardId = computed(() =>
        typeof route.query.openCard === 'string' ? route.query.openCard : null
    );
    const highlightedCardId = ref<string | null>(null);
    const cardsColRef = ref<HTMLElement | null>(null);
    const isSingleColumn = useMediaQuery('(max-width: 860px)');
    const expandedCardIds = ref<Set<string>>(new Set(openCardId.value ? [openCardId.value] : []));

    const indexedCards = computed(() => sectionCards.value.map((card, index) => ({ card, index })));
    const leftColumnCards = computed(() => indexedCards.value.filter((_, idx) => idx % 2 === 0));
    const rightColumnCards = computed(() => indexedCards.value.filter((_, idx) => idx % 2 === 1));

    const isCardExpanded = (cardId: string) => expandedCardIds.value.has(cardId);

    const handleToggleCardExpand = (cardId: string) => {
        const next = new Set(expandedCardIds.value);
        if (next.has(cardId)) {
            next.delete(cardId);
        } else {
            next.add(cardId);
        }
        expandedCardIds.value = next;
    };

    watch(sectionId, () => {
        expandedCardIds.value = new Set(openCardId.value ? [openCardId.value] : []);
    });

    watch(openCardId, (targetId) => {
        if (targetId && !expandedCardIds.value.has(targetId)) {
            const next = new Set(expandedCardIds.value);
            next.add(targetId);
            expandedCardIds.value = next;
        }
    });

    const scrollToOpenCard = async () => {
        const targetId = openCardId.value;
        if (!targetId) return;
        await nextTick();
        const el = cardsColRef.value?.querySelector<HTMLElement>(`[data-card-id="${targetId}"]`);
        if (!el) return;
        if (typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        highlightedCardId.value = targetId;
        window.setTimeout(() => {
            if (highlightedCardId.value === targetId) {
                highlightedCardId.value = null;
            }
        }, 1600);
    };

    watch([openCardId, () => sectionCards.value.length], () => {
        void scrollToOpenCard();
    });

    onMounted(() => {
        void scrollToOpenCard();
    });

    const { isOpen: isOpenModal, triggerEl, open, close } = useModalController();
    const typeModal = ref<'create' | 'update'>('create');
    const curUpdateCard = ref<Card | null>(null);

    const handleGoBack = () => router.push(HOME_PATH);

    const handleOpenCreateModal = (e?: MouseEvent) => {
        typeModal.value = 'create';
        curUpdateCard.value = null;
        open(e ?? null);
    };

    const handleOpenUpdateModal = (card: Card, trigger?: HTMLElement | null) => {
        typeModal.value = 'update';
        curUpdateCard.value = card;
        open(trigger ?? null);
    };

    const handleCloseModal = () => {
        curUpdateCard.value = null;
        close();
    };
</script>

<template>
    <div class="cards-page">
        <div class="cards-header">
            <div class="cards-nav-row">
                <button
                    type="button"
                    class="btn-outline back-btn"
                    @click="handleGoBack"
                >
                    ← К разделам
                </button>
                <button
                    v-if="showHeaderCreateBtn"
                    type="button"
                    class="btn-block mobile-new-card-btn"
                    @click="handleOpenCreateModal"
                >
                    + Новая карточка
                </button>
            </div>

            <div
                v-if="section"
                class="section-hero"
                :class="`sp-${section.color}`"
            >
                <div
                    class="section-hero-spine"
                    :class="`sp-${section.color}`"
                >
                    <span class="hero-num">{{ sectionIndex }}</span>
                    <span class="hero-tag">РАЗДЕЛ</span>
                </div>

                <div class="section-hero-body">
                    <div class="sec-bar">
                        <h1>{{ section.name }}</h1>
                        <span
                            v-if="sectionCards.length > 0"
                            class="mastery-pct mobile-mastery-pct"
                            :title="`Средний прогресс освоения раздела: ${sectionMasteryPercent}%`"
                        >
                            {{ sectionMasteryPercent }}%
                        </span>
                        <button
                            v-if="showHeaderCreateBtn"
                            type="button"
                            class="btn-block new-card-btn"
                            @click="handleOpenCreateModal"
                        >
                            + Новая карточка
                        </button>
                    </div>

                    <div class="hero-bottom">
                        <div class="hero-pills">
                            <span class="pill hero-neutral-pill">
                                Карточек: {{ sectionStats.total }}
                            </span>
                            <span
                                v-if="section.isHiddenFromReview"
                                class="pill warn"
                            >
                                Скрыт от повторения
                            </span>
                            <template v-else>
                                <span
                                    v-if="sectionStats.newCount"
                                    class="pill ready"
                                >
                                    Новые: {{ sectionStats.newCount }}
                                </span>
                                <span
                                    v-if="sectionStats.overdueCount"
                                    class="pill overdue"
                                >
                                    Просрочено: {{ sectionStats.overdueCount }}
                                </span>
                                <span
                                    v-if="scheduledCount"
                                    class="pill ok"
                                >
                                    По плану: {{ scheduledCount }}
                                </span>
                                <span
                                    v-if="sectionStats.hiddenCount"
                                    class="pill hero-neutral-pill"
                                >
                                    Скрыто: {{ sectionStats.hiddenCount }}
                                </span>
                            </template>
                        </div>

                        <span
                            v-if="sectionCards.length > 0"
                            class="mastery-pct desktop-mastery-pct"
                            :title="`Средний прогресс освоения раздела: ${sectionMasteryPercent}%`"
                        >
                            {{ sectionMasteryPercent }}%
                        </span>
                    </div>
                </div>
            </div>

            <div
                v-else
                class="sec-bar"
            >
                <h1>Раздел</h1>
            </div>
        </div>

        <DataStateCard
            v-if="isInitialLoading"
            mode="loading"
            title="Загружаем карточки…"
            description="Подгружаем содержимое раздела."
        />

        <DataStateCard
            v-else-if="hasInitialError"
            mode="error"
            title="Не удалось загрузить карточки"
            :description="authStore.dataError ?? undefined"
            :is-busy="authStore.isLoadingData"
            @retry="authStore.loadUserData()"
        />

        <DataStateCard
            v-else-if="!section"
            mode="error"
            title="Раздел не найден"
            description="Возможно, раздел был удалён или ещё не загрузился."
            action-label="К разделам"
            @retry="handleGoBack"
        />

        <div
            v-else-if="!sectionCards.length"
            class="empty-page-wrap"
        >
            <div class="empty-box">
                <h2>В этом разделе пока нет карточек</h2>
                <p>
                    Добавьте первую карточку с конспектом, формулой или определением для повторения.
                </p>
                <button
                    type="button"
                    class="btn-block"
                    @click="handleOpenCreateModal"
                >
                    + Создать первую карточку
                </button>
            </div>
        </div>

        <div
            v-else
            ref="cardsColRef"
            class="cards-col"
            :class="{ 'cards-col--single': isSingleColumn }"
        >
            <template v-if="isSingleColumn">
                <CardItem
                    v-for="{ card, index } in indexedCards"
                    :key="card.id"
                    :card="card"
                    :index="index"
                    :section-color="section.color"
                    :expanded="isCardExpanded(card.id)"
                    :is-highlighted="highlightedCardId === card.id"
                    :when-get-update-card="handleOpenUpdateModal"
                    @toggle-expand="handleToggleCardExpand(card.id)"
                />
            </template>
            <template v-else>
                <div class="cards-column">
                    <CardItem
                        v-for="{ card, index } in leftColumnCards"
                        :key="card.id"
                        :card="card"
                        :index="index"
                        :section-color="section.color"
                        :expanded="isCardExpanded(card.id)"
                        :is-highlighted="highlightedCardId === card.id"
                        :when-get-update-card="handleOpenUpdateModal"
                        @toggle-expand="handleToggleCardExpand(card.id)"
                    />
                </div>
                <div class="cards-column">
                    <CardItem
                        v-for="{ card, index } in rightColumnCards"
                        :key="card.id"
                        :card="card"
                        :index="index"
                        :section-color="section.color"
                        :expanded="isCardExpanded(card.id)"
                        :is-highlighted="highlightedCardId === card.id"
                        :when-get-update-card="handleOpenUpdateModal"
                        @toggle-expand="handleToggleCardExpand(card.id)"
                    />
                </div>
            </template>
        </div>

        <Teleport to="body">
            <Modal
                v-if="isOpenModal"
                :section-id="sectionId"
                :type="typeModal"
                :card="curUpdateCard"
                :trigger-el="triggerEl"
                :when-close="handleCloseModal"
            />
        </Teleport>
    </div>
</template>

<style scoped lang="scss">
    .cards-page {
        display: flex;
        flex: 1 0 auto;
        flex-direction: column;
        width: 100%;
    }

    .cards-page :deep(.empty-page-wrap),
    .empty-page-wrap {
        flex: 1 1 auto;
        min-height: 0;
        padding: 16px 0;
    }

    .cards-header {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 14px;
        margin-bottom: 24px;
    }

    .cards-nav-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
    }

    .mobile-new-card-btn {
        display: none;
    }

    .section-hero {
        position: relative;
        display: grid;
        grid-template-columns: 74px 1fr;
        width: 100%;
        color: var(--on-accent-1);
        background: var(--accent-1);
        border: 2.5px solid var(--border);
        border-radius: 18px;
        box-shadow: 7px 7px 0 var(--sp-bg, var(--hero-shadow));
        overflow: hidden;
    }

    .section-hero-spine {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 18px 8px;
        border-right: 2.5px solid var(--border);
    }

    .hero-num {
        font-family: var(--display);
        font-size: 1.5rem;
        font-weight: 900;
        line-height: 1;
    }

    .hero-tag {
        font-family: var(--mono);
        font-size: 0.6rem;
        font-weight: 700;
        letter-spacing: 0.14em;
        writing-mode: vertical-rl;
        transform: rotate(180deg);
        opacity: 0.78;
    }

    .section-hero-body {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 18px;
        min-width: 0;
        padding: 22px 24px;
        background: var(--accent-1);

        &::before {
            position: absolute;
            top: 0;
            right: 0;
            left: 0;
            height: 5px;
            content: '';
            background: repeating-linear-gradient(
                90deg,
                var(--sp-bg, var(--accent-2)) 0 18px,
                transparent 18px 24px
            );
        }
    }

    .sec-bar {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        width: 100%;

        h1 {
            flex: 1 1 220px;
            min-width: 0;
            font-family: var(--display);
            font-size: clamp(1.24rem, 2.5vw, 1.95rem);
            font-weight: 900;
            line-height: 1.15;
            text-transform: uppercase;
            overflow-wrap: break-word;
        }
    }

    .new-card-btn {
        flex-shrink: 0;
        white-space: nowrap;
    }

    .mobile-mastery-pct {
        display: none;
    }

    .hero-bottom {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        padding-top: 14px;
        border-top: 1.5px dashed rgb(247 244 236 / 18%);
    }

    .hero-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .hero-neutral-pill {
        color: var(--on-accent-1);
        background: rgb(247 244 236 / 10%);
        border-color: rgb(247 244 236 / 26%);
    }

    .mastery-pct {
        color: var(--accent-3);
        font-family: var(--display);
        font-size: 1.15rem;
        font-weight: 900;
        line-height: 1;
        white-space: nowrap;
    }

    .cards-col {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        align-items: start;
        gap: 18px;
    }

    .cards-col--single {
        grid-template-columns: 1fr;
    }

    .cards-column {
        display: flex;
        flex-direction: column;
        gap: 18px;
        min-width: 0;
    }

    @media (max-width: 860px) {
        .cards-col {
            grid-template-columns: 1fr;
        }
    }

    .empty-box {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
        width: min(560px, 100%);
        padding: 44px 24px;
        text-align: center;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: var(--radius);
        box-shadow: 5px 5px 0 var(--shadow);

        h2 {
            font-family: var(--display);
            font-size: clamp(1.05rem, 2.2vw, 1.3rem);
            font-weight: 700;
        }

        p {
            max-width: 440px;
            color: var(--muted);
            font-size: 0.94rem;
        }
    }

    @media (max-width: 768px) {
        .cards-page {
            display: flex;
            flex: 1 0 auto;
            flex-direction: column;
            min-height: 100%;
            padding-top: 10px;
        }

        .cards-header {
            gap: 10px;
            margin-bottom: 14px;
        }

        .cards-page :deep(.empty-page-wrap),
        .empty-page-wrap {
            padding: 6px 0 var(--mobile-dock-clearance);
        }

        .empty-box {
            gap: 10px;
            padding: 20px 16px;
        }

        .section-hero {
            grid-template-columns: 1fr;
            box-shadow: 5px 5px 0 var(--sp-bg, var(--hero-shadow));
        }

        .section-hero-spine {
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
            padding: 8px 14px;
            border-right: none;
            border-bottom: 2px solid var(--border);
        }

        .hero-num {
            font-size: 1rem;
        }

        .hero-tag {
            font-size: 0.64rem;
            letter-spacing: 0.12em;
            writing-mode: horizontal-tb;
            transform: none;
        }

        .section-hero-body {
            gap: 12px;
            padding: 14px;

            &::before {
                display: none;
            }
        }

        .sec-bar {
            flex-wrap: nowrap;
            align-items: flex-start;
            gap: 12px;

            h1 {
                flex: 1 1 auto;
                font-size: clamp(1.06rem, 4.5vw, 1.32rem);
            }
        }

        .desktop-mastery-pct {
            display: none;
        }

        .mobile-mastery-pct {
            display: inline-flex;
            flex-shrink: 0;
            padding-top: 2px;
            font-size: 1.05rem;
        }

        .hero-bottom {
            padding-top: 10px;
        }

        .hero-pills {
            gap: 6px;

            .pill {
                padding: 4px 9px;
                font-size: 0.72rem;
            }
        }

        .new-card-btn {
            display: none;
        }

        .mobile-new-card-btn {
            display: inline-flex;
            flex-shrink: 0;
            padding: 9px 13px;
            font-size: 0.72rem;
            white-space: nowrap;
        }

        .cards-col {
            padding-bottom: calc(var(--mobile-dock-clearance) + 12px);
        }
    }
</style>
