<script setup lang="ts">
    import { computed, nextTick, onMounted, ref, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import { HOME_PATH, REPETITION_PATH } from '@/app/routing/constants';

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
            sectionCards.value.filter((card) => cardStore.getCardStatus(card) === 'scheduled')
                .length
    );
    const sectionMasteryPercent = computed(() => {
        if (!sectionCards.value.length) return 0;
        const sum = sectionCards.value.reduce((acc, card) => acc + getCardProgressPercent(card), 0);
        return Math.round(sum / sectionCards.value.length);
    });
    const firstDueCardInSection = computed(() =>
        sectionCards.value.find((card) => {
            const st = cardStore.getCardStatus(card);
            return st === 'ready' || st === 'overdue';
        })
    );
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

    const handleReviewSection = () => {
        if (!firstDueCardInSection.value) return;
        void router.push({
            path: REPETITION_PATH,
            query: { cardId: firstDueCardInSection.value.id },
        });
    };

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
            <button
                type="button"
                class="btn-outline back-btn"
                @click="handleGoBack"
            >
                ← К разделам
            </button>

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
                        <div class="hero-actions">
                            <button
                                v-if="firstDueCardInSection && !section.isHiddenFromReview"
                                type="button"
                                class="btn-review-section"
                                @click="handleReviewSection"
                            >
                                Повторить →
                            </button>
                            <button
                                v-if="showHeaderCreateBtn"
                                type="button"
                                class="btn-block new-card-btn"
                                @click="handleOpenCreateModal"
                            >
                                + Новая карточка
                            </button>
                        </div>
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
                            </template>
                        </div>

                        <div
                            v-if="sectionCards.length > 0"
                            class="mastery-box"
                            :title="`Средний прогресс освоения раздела: ${sectionMasteryPercent}%`"
                        >
                            <div class="mastery-label">
                                <span>ОСВОЕНИЕ</span>
                                <span class="mastery-pct">{{ sectionMasteryPercent }}%</span>
                            </div>
                            <div class="mastery-track">
                                <div
                                    class="mastery-fill"
                                    :style="{ width: `${sectionMasteryPercent}%` }"
                                />
                            </div>
                        </div>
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
        >
            <CardItem
                v-for="(card, index) in sectionCards"
                :key="card.id"
                :card="card"
                :index="index"
                :section-color="section.color"
                :initial-expanded="openCardId === card.id"
                :is-highlighted="highlightedCardId === card.id"
                :when-get-update-card="handleOpenUpdateModal"
            />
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
        width: 100%;
        max-width: 820px;
        margin: 0 auto;
    }

    .cards-header {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 14px;
        margin-bottom: 24px;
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

    .hero-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
    }

    .btn-review-section {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 12px 18px;
        color: var(--sp-yellow-ink);
        font-family: var(--ui);
        font-size: 0.84rem;
        font-weight: 700;
        letter-spacing: 0.02em;
        text-transform: uppercase;
        white-space: nowrap;
        background: var(--sp-yellow);
        border: 2px solid var(--border);
        border-radius: 10px;
        box-shadow: 4px 4px 0 var(--btn-shadow);
        transition:
            transform 0.14s ease,
            box-shadow 0.14s ease;
        cursor: pointer;

        &:hover {
            box-shadow: 6px 6px 0 var(--btn-shadow);
            transform: translate(-2px, -2px);
        }

        &:active {
            box-shadow: 2px 2px 0 var(--btn-shadow);
            transform: translate(1px, 1px);
        }
    }

    .new-card-btn {
        flex-shrink: 0;
        white-space: nowrap;
    }

    .hero-bottom {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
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

    .mastery-box {
        display: flex;
        flex-direction: column;
        gap: 5px;
        min-width: 168px;
    }

    .mastery-label {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        color: rgb(247 244 236 / 70%);
        font-family: var(--mono);
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.08em;
    }

    .mastery-pct {
        color: var(--accent-3);
        font-family: var(--display);
        font-size: 0.86rem;
        font-weight: 900;
    }

    .mastery-track {
        width: 100%;
        height: 9px;
        background: rgb(247 244 236 / 14%);
        border: 1.5px solid rgb(247 244 236 / 32%);
        border-radius: 999px;
        overflow: hidden;
    }

    .mastery-fill {
        height: 100%;
        background: linear-gradient(90deg, var(--ok), var(--accent-3));
        border-radius: 999px;
        transition: width 0.4s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .cards-col {
        display: flex;
        flex-direction: column;
        gap: 16px;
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
            padding-top: 14px;
        }

        .empty-box {
            padding: 28px 18px;
        }

        .section-hero {
            grid-template-columns: 48px 1fr;
            box-shadow: 5px 5px 0 var(--sp-bg, var(--hero-shadow));
        }

        .section-hero-spine {
            padding: 14px 4px;
        }

        .hero-num {
            font-size: 1.12rem;
        }

        .section-hero-body {
            gap: 14px;
            padding: 16px 14px;
        }

        .sec-bar {
            gap: 10px;

            h1 {
                font-size: clamp(1.05rem, 4.4vw, 1.35rem);
            }
        }

        .new-card-btn,
        .btn-review-section {
            padding: 9px 13px;
            font-size: 0.72rem;
        }

        .mastery-box {
            width: 100%;
        }
    }
</style>
