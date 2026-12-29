<script setup lang="ts">
    import { computed, nextTick, onMounted, ref, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import DataStateCard from '@/shared/ui/components/DataStateCard.vue';

    import { useModalController } from '@/composables';
    import type { Card } from '@/domain';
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
    const sectionCards = computed(() => cardStore.getCardsBySection(sectionId.value));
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

            <div class="sec-bar">
                <h1>{{ section?.name ?? 'Раздел' }}</h1>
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
                v-for="card in sectionCards"
                :key="card.id"
                :card="card"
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
        gap: 10px;
        margin-bottom: 20px;
    }

    .sec-bar {
        display: flex;
        flex-wrap: nowrap;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        width: 100%;

        h1 {
            flex: 1 1 auto;
            min-width: 0;
            font-family: var(--display);
            font-size: clamp(1.18rem, 2.5vw, 2rem);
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

        .sec-bar {
            gap: 10px;

            h1 {
                font-size: clamp(1.05rem, 4.4vw, 1.35rem);
            }
        }

        .new-card-btn {
            padding: 9px 13px;
            font-size: 0.72rem;
        }
    }
</style>
