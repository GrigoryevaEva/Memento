<script setup lang="ts">
    import { computed, ref } from 'vue';

    import DataStateCard from '@/shared/ui/components/DataStateCard.vue';

    import { useModalController } from '@/composables';
    import type { Section } from '@/domain';
    import { useAuthStore, useCardStore, useSectionStore } from '@/stores';

    import Modal from './components/Modal.vue';
    import SectionCard from './components/Section.vue';
    import TimeRepetitionLabel from './components/TimeRepetitionLabel.vue';

    const authStore = useAuthStore();
    const cardStore = useCardStore();
    const sectionStore = useSectionStore();

    const isInitialLoading = computed(
        () => authStore.isLoadingData && sectionStore.isEmpty && cardStore.isEmpty
    );
    const hasInitialError = computed(
        () => Boolean(authStore.dataError) && sectionStore.isEmpty && cardStore.isEmpty
    );
    const showHeaderCreateBtn = computed(
        () => !isInitialLoading.value && !hasInitialError.value && !sectionStore.isEmpty
    );

    const { isOpen: isOpenModal, triggerEl, open, close } = useModalController();

    const typeModal = ref<'create' | 'update'>('create');
    const curUpdateSection = ref<Section | null>(null);

    const dragSrcIdx = ref<number | null>(null);
    const dragOverIdx = ref<number | null>(null);

    const handleOpenCreateModal = (e?: MouseEvent) => {
        typeModal.value = 'create';
        curUpdateSection.value = null;
        open(e ?? null);
    };

    const handleOpenUpdateModal = (section: Section, trigger?: HTMLElement | null) => {
        typeModal.value = 'update';
        curUpdateSection.value = section;
        open(trigger ?? null);
    };

    const handleCloseModal = () => {
        curUpdateSection.value = null;
        close();
    };

    const handleDragStart = (index: number, event: DragEvent) => {
        dragSrcIdx.value = index;
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
        }
    };

    const handleDragEnd = () => {
        dragSrcIdx.value = null;
        dragOverIdx.value = null;
    };

    const handleDragOver = (index: number) => {
        if (dragSrcIdx.value === null || dragSrcIdx.value === index) return;
        dragOverIdx.value = index;
    };

    const handleDragLeave = (index: number) => {
        if (dragOverIdx.value === index) {
            dragOverIdx.value = null;
        }
    };

    const handleDropCard = (targetIndex: number) => {
        if (dragSrcIdx.value !== null && dragSrcIdx.value !== targetIndex) {
            sectionStore.reorderSections(dragSrcIdx.value, targetIndex);
        }
        dragSrcIdx.value = null;
        dragOverIdx.value = null;
    };
</script>

<template>
    <div class="sections-page">
        <TimeRepetitionLabel v-if="cardStore.hasDueCards" />

        <div class="sec-bar">
            <h1>Мои разделы</h1>
            <button
                v-if="showHeaderCreateBtn"
                type="button"
                class="btn-block create-section-btn"
                @click="handleOpenCreateModal"
            >
                + Новый раздел
            </button>
        </div>

        <DataStateCard
            v-if="isInitialLoading"
            mode="loading"
            title="Загружаем разделы…"
            description="Подготавливаем ваши разделы и расписание повторений."
        />

        <DataStateCard
            v-else-if="hasInitialError"
            mode="error"
            title="Не удалось загрузить разделы"
            :description="authStore.dataError ?? undefined"
            :is-busy="authStore.isLoadingData"
            @retry="authStore.loadUserData()"
        />

        <div
            v-else-if="sectionStore.isEmpty"
            class="empty-page-wrap"
        >
            <div class="empty-box">
                <h2>Создайте первый раздел для ваших карточек</h2>
                <p>
                    Организуйте темы по папкам, чтобы отслеживать повторения по кривой Эббингауза.
                </p>
                <button
                    type="button"
                    class="btn-block"
                    @click="handleOpenCreateModal"
                >
                    + Создать первый раздел
                </button>
            </div>
        </div>

        <div
            v-else
            class="grid"
        >
            <SectionCard
                v-for="(section, index) in sectionStore.sections"
                :key="section.id"
                :section="section"
                :index="index"
                :is-dragging="dragSrcIdx === index"
                :is-drag-over="dragOverIdx === index"
                :when-get-update-section="handleOpenUpdateModal"
                @drag-start="handleDragStart"
                @drag-end="handleDragEnd"
                @drag-over="handleDragOver"
                @drag-leave="handleDragLeave"
                @drop-card="handleDropCard"
            />
        </div>

        <Teleport to="body">
            <Modal
                v-if="isOpenModal"
                :type="typeModal"
                :section="curUpdateSection"
                :trigger-el="triggerEl"
                :when-close="handleCloseModal"
            />
        </Teleport>
    </div>
</template>

<style scoped lang="scss">
    .sections-page {
        display: flex;
        flex: 1 0 auto;
        flex-direction: column;
        width: 100%;
    }

    .sec-bar {
        display: flex;
        flex-wrap: nowrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 18px;

        h1 {
            min-width: 0;
            font-family: var(--display);
            font-size: clamp(1.18rem, 2.5vw, 2rem);
            font-weight: 900;
            text-transform: uppercase;
        }
    }

    .create-section-btn {
        flex-shrink: 0;
        white-space: nowrap;
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 20px;
    }

    @media (max-width: 1024px) {
        .grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }

    @media (max-width: 640px) {
        .grid {
            grid-template-columns: 1fr;
        }
    }

    .empty-box {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
        width: min(560px, 100%);
        padding: 48px 24px;
        text-align: center;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: var(--radius);
        box-shadow: 6px 6px 0 var(--shadow);

        h2 {
            font-family: var(--display);
            font-size: clamp(1.05rem, 2.2vw, 1.35rem);
            font-weight: 700;
        }

        p {
            max-width: 440px;
            color: var(--muted);
            font-size: 0.94rem;
        }
    }

    @media (max-width: 768px) {
        .sections-page {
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
                font-size: clamp(1.05rem, 4.6vw, 1.35rem);
            }
        }

        .create-section-btn {
            padding: 9px 13px;
            font-size: 0.68rem;
        }

        .grid {
            padding-bottom: calc(var(--mobile-dock-clearance) + 12px);
        }
    }
</style>
