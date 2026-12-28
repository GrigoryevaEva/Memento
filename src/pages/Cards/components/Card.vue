<script setup lang="ts">
    import { computed, ref } from 'vue';

    import Badge from '@/shared/ui/components/Badge.vue';
    import CardContainer from '@/shared/ui/components/CardContainer.vue';
    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import {
        type Card,
        formatCardRepeatDate,
        formatDateOnly,
        formatRelativeTimeRu,
        getCardProgressPercent,
    } from '@/domain';
    import { useCardStore } from '@/stores';

    interface Props {
        card: Card;
        whenGetUpdateCard: (card: Card) => void;
    }

    const props = defineProps<Props>();

    const cardStore = useCardStore();
    const isExpandedText = ref(false);

    const status = computed(() => cardStore.getCardStatus(props.card));

    const statusText = computed(() => {
        if (status.value === 'ready') return 'Готова к повторению';
        if (status.value === 'overdue') return 'Просрочено';
        return formatRelativeTimeRu(props.card.repeatInfo.nextRepeat, cardStore.nowMs);
    });

    const containerTheme = computed(() => (status.value === 'scheduled' ? 'main' : status.value));
    const percentText = computed(() => `${getCardProgressPercent(props.card)}%`);
    const repeatInfoText = computed(() =>
        props.card.repeatInfo.level === 0
            ? 'Новая'
            : `Этап ${props.card.repeatInfo.level}. Повторение ${formatCardRepeatDate(props.card)}`
    );
    const createdText = computed(() => `Создана: ${formatDateOnly(props.card.createdAt)}`);

    const toggleExpand = () => {
        isExpandedText.value = !isExpandedText.value;
    };

    const handleEdit = () => props.whenGetUpdateCard(props.card);
    const handleDelete = () => cardStore.deleteCard(props.card.id);
</script>

<template>
    <CardContainer
        :theme="containerTheme"
        :when-edit="handleEdit"
        :when-delete="handleDelete"
    >
        <div class="card">
            <div class="cardHeader">
                <Badge
                    :class="`${status}Badge`"
                    :text="statusText"
                    size="sm"
                />
                <CustomText
                    class="cardName"
                    :text="card.name"
                    size="lg"
                />
            </div>

            <div class="textContainer">
                <div class="iconContainer">
                    <CustomButton
                        class="icon"
                        theme="transparent"
                        :shadow="false"
                        :icon="isExpandedText ? 'chevronDown' : 'chevronRight'"
                        :aria-label="isExpandedText ? 'Свернуть текст' : 'Развернуть текст'"
                        :when-click="toggleExpand"
                    />
                </div>
                <CustomText
                    class="cardText"
                    :class="{ collapsed: !isExpandedText }"
                    :text="card.text"
                    size="sm"
                    light-font
                />
            </div>

            <div class="progressContainer">
                <Badge
                    class="percentBadge"
                    :text="percentText"
                />
                <Badge
                    class="repetitionInfo"
                    :text="repeatInfoText"
                />
            </div>

            <div class="infoContainer">
                <CustomText
                    class="infoText"
                    :text="createdText"
                    size="xs"
                />
                <CustomText
                    class="infoText"
                    text="•"
                    size="xs"
                />
                <CustomText
                    class="infoText"
                    :text="`Забыта: ${card.forgetCount}`"
                    size="xs"
                />
            </div>
        </div>
    </CardContainer>
</template>

<style scoped lang="scss">
    .card {
        display: flex;
        flex-direction: column;
        gap: var(--gap-4);

        flex: 1;
        min-width: 0;
    }

    .cardHeader {
        display: flex;
        align-items: center;
        gap: var(--gap-2);
        flex-wrap: wrap;

        .cardName {
            overflow-wrap: break-word;
            min-width: 0;
        }

        .readyBadge {
            background-color: var(--bg-yellow-100);
            color: var(--text-yellow-700);
        }

        .overdueBadge {
            background-color: var(--bg-pink-100);
            color: var(--text-pink-700);
        }

        .scheduledBadge {
            background-color: var(--bg-purple-100);
            color: var(--text-purple-700);
        }
    }

    .textContainer {
        display: flex;
        align-items: flex-start;
        gap: var(--gap-2);
        min-width: 0;

        .iconContainer {
            display: flex;
            align-items: center;
            flex-shrink: 0;
        }

        .icon {
            color: var(--text-purple-700);
        }

        .cardText {
            color: var(--text-purple-700);
            white-space: pre-wrap;
            overflow-wrap: break-word;
            min-width: 0;
            line-height: var(--line-height-normal);
            padding-top: 0.35rem;
        }
    }

    .progressContainer {
        display: flex;
        gap: var(--gap-2);
        flex-wrap: wrap;

        .percentBadge {
            background-color: var(--bg-blue-50);
            color: var(--text-blue-600);
        }

        .repetitionInfo {
            background-color: var(--bg-purple-50);
            color: var(--text-purple-700);
        }
    }

    .infoContainer {
        display: flex;
        gap: var(--gap-2);
        flex-wrap: wrap;

        .infoText {
            color: var(--text-purple-630);
        }
    }

    .collapsed {
        display: -webkit-box;
        -webkit-line-clamp: 3;
        line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }
</style>
