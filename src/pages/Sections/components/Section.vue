<script setup lang="ts">
    import { computed } from 'vue';
    import { useRouter } from 'vue-router';

    import { CARDS_PATH } from '@/app/routing/constants';

    import IconSprite from '@/shared/ui/assets/icons/IconSprite.vue';
    import CardContainer from '@/shared/ui/components/CardContainer.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import type { Section } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    interface Props {
        section: Section;
        whenGetUpdateSection: (section: Section) => void;
    }

    const props = defineProps<Props>();

    const sectionStore = useSectionStore();
    const cardStore = useCardStore();
    const router = useRouter();

    const stats = computed(() => cardStore.getSectionStats(props.section.id));

    const handleTransferToCards = () => router.push(CARDS_PATH(props.section.id));
    const handleUpdate = () => props.whenGetUpdateSection(props.section);
    const handleDelete = () => sectionStore.deleteSection(props.section.id);
</script>

<template>
    <CardContainer
        :clickable="true"
        :when-edit="handleUpdate"
        :when-delete="handleDelete"
        @click="handleTransferToCards"
    >
        <div class="section">
            <div>
                <div
                    class="iconContainer"
                    :class="`${section.color}BcgColor`"
                >
                    <IconSprite
                        name="folderOpen"
                        class="icon"
                    />
                </div>
            </div>
            <div class="sectionInfo">
                <CustomText
                    class="name"
                    :text="section.name"
                    size="xl"
                />
                <CustomText
                    class="count"
                    :text="`Карточек: ${stats.total}`"
                    size="sm"
                />
                <CustomText
                    v-if="stats.newCount"
                    class="new"
                    :text="`Новые: ${stats.newCount}`"
                    size="sm"
                />
                <CustomText
                    v-if="stats.overdueCount"
                    class="overdue"
                    :text="`Просрочено: ${stats.overdueCount}`"
                    size="sm"
                />
            </div>
        </div>
    </CardContainer>
</template>

<style scoped lang="scss">
    .section {
        display: flex;
        align-items: center;
        gap: var(--gap-4);

        min-width: 0;
        width: 100%;

        &Info {
            display: flex;
            flex-direction: column;
            gap: var(--gap-1);

            flex: 1;
            min-width: 0;

            .name {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .count {
                color: var(--text-purple-650);
            }

            .new {
                color: var(--text-pink-600);
            }

            .overdue {
                color: var(--text-red-600);
            }
        }
    }

    .icon {
        width: 1.75rem;
        height: 1.75rem;
        color: var(--text-purple-700);
    }

    .iconContainer {
        padding: var(--padding-3);
        width: fit-content;
        border-radius: var(--radius-2xl);
    }

    $colors: 'purple', 'pink', 'blue', 'green', 'yellow', 'orange';
    @each $color in $colors {
        .#{$color}BcgColor {
            background-color: var(--bg-#{$color}-200);
        }
    }
</style>
