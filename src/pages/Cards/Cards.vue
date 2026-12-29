<script setup lang="ts">
    import { computed, nextTick, onMounted, ref, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import { useModalController } from '@/composables';
    import type { Card } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    import CardItem from './components/Card.vue';
    import Modal from './components/Modal.vue';

    const route = useRoute();
    const router = useRouter();

    const sectionStore = useSectionStore();
    const cardStore = useCardStore();

    const sectionId = computed(() => String(route.params.id ?? ''));
    const section = computed(() => sectionStore.getSectionById(sectionId.value));
    const sectionCards = computed(() => cardStore.getCardsBySection(sectionId.value));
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
        <div class="sec-bar">
            <div class="sec-bar-left">
                <button
                    type="button"
                    class="btn-outline back-btn"
                    @click="handleGoBack"
                >
                    ← К разделам
                </button>
                <h1>{{ section?.name ?? 'Раздел' }}</h1>
            </div>

            <button
                type="button"
                class="btn-block new-card-btn"
                @click="handleOpenCreateModal"
            >
                + Новая карточка
            </button>
        </div>

        <div
            v-if="!sectionCards.length"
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

    .sec-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 20px;

        h1 {
            font-family: var(--display);
            font-size: clamp(1.38rem, 2.5vw, 2rem);
            font-weight: 900;
            text-transform: uppercase;
            word-break: break-word;
        }
    }

    .sec-bar-left {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
        min-width: 0;
    }

    .new-card-btn {
        margin-left: auto;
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
            padding-top: 14px;
        }

        .sec-bar {
            align-items: flex-start;
        }

        .new-card-btn {
            align-self: flex-end;
            margin-left: auto;
        }
    }
</style>
