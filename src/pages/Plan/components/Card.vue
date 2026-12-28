<script setup lang="ts">
    import { computed } from 'vue';
    import { useRouter } from 'vue-router';

    import { CARDS_PATH } from '@/app/routing/constants';

    import IconSprite from '@/shared/ui/assets/icons/IconSprite.vue';
    import CardContainer from '@/shared/ui/components/CardContainer.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import { type Card, formatDayMonth, formatRelativeTimeRu, formatWeekDay } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    interface Props {
        card: Card;
    }

    const props = defineProps<Props>();

    const cardStore = useCardStore();
    const sectionStore = useSectionStore();
    const router = useRouter();

    const handleTransferToCards = () => router.push(CARDS_PATH(props.card.sectionId));

    const status = computed(() => cardStore.getCardStatus(props.card));
    const containerTheme = computed(() => (status.value === 'scheduled' ? 'main' : status.value));
    const relativeTime = computed(() =>
        formatRelativeTimeRu(props.card.repeatInfo.nextRepeat, cardStore.nowMs)
    );
    const dayMonth = computed(() => formatDayMonth(props.card.repeatInfo.nextRepeat));
    const weekDay = computed(() => formatWeekDay(props.card.repeatInfo.nextRepeat));
    const sectionName = computed(
        () => sectionStore.getSectionById(props.card.sectionId)?.name ?? ''
    );
</script>

<template>
    <CardContainer
        :hover="false"
        :theme="containerTheme"
    >
        <div class="planCard">
            <div class="topContent">
                <div
                    class="iconContainer"
                    :class="containerTheme"
                >
                    <IconSprite
                        name="calendar"
                        class="icon"
                    />
                </div>
                <div
                    class="textContainer"
                    :class="containerTheme"
                >
                    <CustomText
                        class="date"
                        :text="dayMonth"
                        size="xl"
                    />
                    <CustomText
                        class="dateInfo"
                        text="•"
                        size="sm"
                    />
                    <CustomText
                        class="dateInfo"
                        :text="weekDay"
                        size="sm"
                    />
                    <template v-if="status === 'overdue'">
                        <CustomText
                            class="dateInfo"
                            text="•"
                            size="sm"
                        />
                        <CustomText
                            class="dateInfo"
                            text="Просрочено"
                            size="sm"
                        />
                    </template>
                    <template v-else-if="status === 'ready'">
                        <CustomText
                            class="dateInfo"
                            text="•"
                            size="sm"
                        />
                        <CustomText
                            class="dateInfo"
                            text="Готова к повторению"
                            size="sm"
                        />
                    </template>
                </div>
            </div>

            <button
                type="button"
                class="bottomContent"
                @click="handleTransferToCards"
            >
                <div class="cardInfo">
                    <CustomText
                        class="name"
                        :text="card.name"
                        size="xl"
                    />
                    <CustomText
                        class="sectionName"
                        :text="sectionName"
                        size="xs"
                    />
                </div>
                <CustomText
                    class="dateAgo"
                    :text="relativeTime"
                    size="sm"
                />
            </button>
        </div>
    </CardContainer>
</template>

<style scoped lang="scss">
    .planCard {
        display: flex;
        flex-direction: column;
        gap: var(--gap-4);
        width: 100%;

        .topContent {
            display: flex;
            align-items: center;
            gap: var(--gap-3);
            flex: 1;

            .iconContainer {
                background-color: var(--bg-purple-100);
                border-radius: var(--radius-xl);
                padding: var(--padding-3);
                flex-shrink: 0;

                .icon {
                    color: var(--text-purple-650);
                }

                &.ready {
                    background-color: var(--bg-yellow-100);

                    .icon {
                        color: var(--text-yellow-700);
                    }
                }

                &.overdue {
                    background-color: var(--bg-pink-100);

                    .icon {
                        color: var(--text-pink-700);
                    }
                }
            }

            .textContainer {
                display: flex;
                align-items: baseline;
                gap: var(--gap-2);
                flex: 1;
                flex-wrap: wrap;

                .dateInfo {
                    color: var(--text-purple-650);
                }

                &.ready {
                    .date {
                        color: var(--text-yellow-900);
                    }

                    .dateInfo {
                        color: var(--text-yellow-700);
                    }
                }

                &.overdue {
                    .date {
                        color: var(--text-pink-900);
                    }

                    .dateInfo {
                        color: var(--text-pink-700);
                    }
                }
            }
        }

        .bottomContent {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: var(--gap-3);
            width: 100%;
            text-align: left;

            border: 2px var(--border-purple-200) solid;
            border-radius: var(--radius-2xl);
            padding: var(--padding-4);

            transition:
                border-color 0.2s,
                background-color 0.2s;
            cursor: pointer;

            &:hover {
                border-color: var(--border-purple-400);
                background-color: var(--bg-purple-50);
            }

            .cardInfo {
                display: flex;
                flex-direction: column;
                gap: var(--gap-1);
                min-width: 0;

                .name {
                    overflow-wrap: break-word;
                }

                .sectionName {
                    color: var(--text-purple-500);
                }
            }

            .dateAgo {
                flex-shrink: 0;
                background-color: var(--bg-purple-100);
                color: var(--text-purple-700);
                padding: var(--padding-2) var(--padding-3);
                border-radius: var(--radius-2xl);
            }
        }
    }
</style>
