<script setup lang="ts">
    import { computed, ref } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import IconSprite from '@/shared/ui/assets/icons/IconSprite.vue';
    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import { useBreakpoints, useModalController } from '@/composables';
    import { type Card, SECTION_COLORS } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    import CardItem from './components/Card.vue';
    import Modal from './components/Modal.vue';

    const route = useRoute();
    const router = useRouter();

    const sectionStore = useSectionStore();
    const cardStore = useCardStore();

    const { isMobileAndTablet } = useBreakpoints();

    const sectionId = computed(() => String(route.params.id ?? ''));
    const section = computed(() => sectionStore.getSectionById(sectionId.value));
    const sectionCards = computed(() => cardStore.getCardsBySection(sectionId.value));

    const { isOpen: isOpenModal, open, close, toggle } = useModalController();
    const typeModal = ref<'create' | 'update'>('create');
    const curUpdateCard = ref<Card | null>(null);

    const handleGoBack = () => router.push(HOME_PATH);

    const handleToggleCreateModal = () => {
        if (isOpenModal.value && typeModal.value === 'update') {
            typeModal.value = 'create';
            curUpdateCard.value = null;
            return;
        }
        typeModal.value = 'create';
        curUpdateCard.value = null;
        toggle();
    };

    const handleOpenUpdateModal = (card: Card) => {
        typeModal.value = 'update';
        curUpdateCard.value = card;
        open();
    };

    const handleCloseModal = () => {
        curUpdateCard.value = null;
        close();
    };
</script>

<template>
    <div class="cardsPage">
        <div class="cardsHeader">
            <div class="cardsHeaderLeft">
                <CustomButton
                    theme="transparent"
                    :shadow="false"
                    icon="arrowLeft"
                    aria-label="Вернуться к разделам"
                    :when-click="handleGoBack"
                />
                <div class="sectionInfo">
                    <div
                        class="sectionIconContainer"
                        :class="`${section?.color ?? SECTION_COLORS[0]}BcgColor`"
                    >
                        <IconSprite
                            name="folderOpen"
                            class="sectionIcon"
                        />
                    </div>
                    <CustomText
                        class="name"
                        :text="section?.name ?? ''"
                        :type="isMobileAndTablet ? 'text' : 'header'"
                        size="xl"
                    />
                </div>
            </div>
            <CustomButton
                icon="plus"
                :text="isMobileAndTablet ? '' : 'Новая карточка'"
                aria-label="Новая карточка"
                :when-click="handleToggleCreateModal"
            />
        </div>

        <Modal
            v-if="isOpenModal"
            :section-id="sectionId"
            :type="typeModal"
            :card="curUpdateCard"
            :when-close="handleCloseModal"
        />

        <div
            v-if="!sectionCards.length && !isOpenModal"
            class="emptyContainer"
        >
            <IconSprite
                name="fileText"
                class="icon"
            />
            <CustomText
                class="emptyText"
                text="Создайте свою первую карточку"
                size="lg"
            />
            <CustomButton
                icon="plus"
                class="createButton"
                aria-label="Создать первую карточку"
                size="200"
                :when-click="handleToggleCreateModal"
            />
        </div>

        <div
            v-else-if="sectionCards.length"
            class="cardsTile"
        >
            <CardItem
                v-for="card in sectionCards"
                :key="card.id"
                :card="card"
                :when-get-update-card="handleOpenUpdateModal"
            />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .cardsPage {
        display: flex;
        flex-direction: column;
        gap: var(--gap-6);
        flex: 1;
        width: 100%;
    }

    .cardsHeader {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--gap-4);
        width: 100%;

        &Left {
            display: flex;
            align-items: center;
            gap: var(--gap-3);
            min-width: 0;
            flex: 1;
        }

        .sectionInfo {
            display: flex;
            align-items: center;
            gap: var(--gap-3);
            min-width: 0;
            flex: 1;

            .sectionIconContainer {
                padding: var(--padding-3);
                width: fit-content;
                flex-shrink: 0;
                border-radius: var(--radius-2xl);

                .sectionIcon {
                    width: 1.75rem;
                    height: 1.75rem;
                    color: var(--text-purple-700);
                }
            }

            .name {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
        }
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

    .cardsTile {
        display: flex;
        flex-direction: column;
        gap: var(--gap-4);
        width: 100%;
    }

    $colors: 'purple', 'pink', 'blue', 'green', 'yellow', 'orange';
    @each $color in $colors {
        .#{$color}BcgColor {
            background-color: var(--bg-#{$color}-200);
        }
    }
</style>
