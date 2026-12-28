<script setup lang="ts">
    import { ref } from 'vue';

    import IconSprite from '@/shared/ui/assets/icons/IconSprite.vue';
    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import { useBreakpoints, useModalController } from '@/composables';
    import type { Section } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    import Modal from './components/Modal.vue';
    import SectionCard from './components/Section.vue';
    import TimeRepetitionLabel from './components/TimeRepetitionLabel.vue';

    const cardStore = useCardStore();
    const sectionStore = useSectionStore();

    const { isOpen: isOpenModal, open, close, toggle } = useModalController();
    const { isMobileAndTablet } = useBreakpoints();

    const typeModal = ref<'create' | 'update'>('create');
    const curUpdateSection = ref<Section | null>(null);

    const handleToggleCreateModal = () => {
        if (isOpenModal.value && typeModal.value === 'update') {
            typeModal.value = 'create';
            curUpdateSection.value = null;
            return;
        }
        typeModal.value = 'create';
        curUpdateSection.value = null;
        toggle();
    };

    const handleOpenUpdateModal = (section: Section) => {
        typeModal.value = 'update';
        curUpdateSection.value = section;
        open();
    };

    const handleCloseModal = () => {
        curUpdateSection.value = null;
        close();
    };
</script>

<template>
    <div class="sectionsPage">
        <div class="sectionsHeader">
            <TimeRepetitionLabel v-if="cardStore.hasDueCards" />
            <div class="controlContainer">
                <CustomText
                    text="Мои разделы"
                    :type="isMobileAndTablet ? 'text' : 'header'"
                    size="xl"
                />
                <CustomButton
                    icon="plus"
                    :text="isMobileAndTablet ? '' : 'Новый раздел'"
                    aria-label="Новый раздел"
                    :when-click="handleToggleCreateModal"
                />
            </div>
        </div>

        <Modal
            v-if="isOpenModal"
            :type="typeModal"
            :section="curUpdateSection"
            :when-close="handleCloseModal"
        />

        <div
            v-if="sectionStore.isEmpty && !isOpenModal"
            class="emptyContainer"
        >
            <IconSprite
                name="folderOpen"
                class="icon"
            />
            <CustomText
                class="emptyText"
                text="Создайте первый раздел для ваших карточек"
                size="lg"
            />
            <CustomButton
                icon="plus"
                class="createButton"
                aria-label="Создать первый раздел"
                size="200"
                :when-click="handleToggleCreateModal"
            />
        </div>

        <div
            v-else-if="!sectionStore.isEmpty"
            class="sectionTile"
        >
            <SectionCard
                v-for="section in sectionStore.sections"
                :key="section.id"
                :section="section"
                :when-get-update-section="handleOpenUpdateModal"
            />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .sectionsPage {
        display: flex;
        flex-direction: column;
        gap: var(--gap-6);
        flex: 1;
        width: 100%;
    }

    .sectionsHeader {
        display: flex;
        flex-direction: column;
        gap: var(--gap-5);
        width: 100%;
    }

    .controlContainer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--gap-4);
    }

    .emptyContainer {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--gap-6);
        flex: 1;
        min-height: 18rem;

        .icon {
            width: 4rem;
            height: 4rem;
            color: var(--bg-purple-300);
        }

        .emptyText {
            text-align: center;
        }

        .createButton {
            border-radius: var(--radius-full);
            height: 4rem;
            width: 4rem;
        }
    }

    .sectionTile {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
        gap: var(--gap-4);
        width: 100%;
    }
</style>
