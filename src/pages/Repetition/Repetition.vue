<script setup lang="ts">
    import { computed, ref, watch } from 'vue';
    import { useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import IconSprite from '@/shared/ui/assets/icons/IconSprite.vue';
    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import { useBreakpoints } from '@/composables';
    import { type Card, isCardDueForRepetition } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    import ProgressBar from './components/ProgressBar.vue';
    import ReviewCard from './components/ReviewCard.vue';

    const sectionStore = useSectionStore();
    const cardStore = useCardStore();
    const router = useRouter();
    const { isMobileAndTablet } = useBreakpoints();

    const sessionQueue = ref<string[]>([]);
    const initialTotal = ref(0);
    const completedCount = ref(0);
    const sessionInitialized = ref(false);

    const initSession = () => {
        const due = cardStore.dueCards;
        if (due.length === 0) return;
        sessionQueue.value = due.map((card) => card.id);
        initialTotal.value = due.length;
        completedCount.value = 0;
        sessionInitialized.value = true;
    };

    watch(
        () => cardStore.dueCards.length,
        (count) => {
            if (!sessionInitialized.value && count > 0) {
                initSession();
            }
        },
        { immediate: true }
    );

    const currentCard = computed<Card | null>(() => {
        for (const id of sessionQueue.value) {
            const found = cardStore.getCardById(id);
            if (found) return found;
        }
        return null;
    });

    const curSectionName = computed(() =>
        currentCard.value
            ? sectionStore.getSectionById(currentCard.value.sectionId)?.name ?? ''
            : ''
    );

    const handleGoHome = () => router.push(HOME_PATH);

    const handleRemember = async (card: Card) => {
        const updated = await cardStore.rememberCard(card);
        if (!updated) return;

        sessionQueue.value = sessionQueue.value.filter((id) => id !== card.id);
        completedCount.value += 1;
    };

    const handleForget = async (card: Card) => {
        const updated = await cardStore.forgetCard(card);
        if (!updated) return;

        const remaining = sessionQueue.value.filter((id) => id !== card.id);
        if (isCardDueForRepetition(updated, Date.now())) {
            sessionQueue.value = [...remaining, card.id];
        } else {
            sessionQueue.value = remaining;
            completedCount.value += 1;
        }
    };
</script>

<template>
    <div class="repetitionPage">
        <div
            v-if="!isMobileAndTablet"
            class="repetitionHeader"
        >
            <CustomButton
                theme="transparent"
                :shadow="false"
                icon="arrowLeft"
                aria-label="На главную"
                :when-click="handleGoHome"
            />
            <CustomText
                text="Повторение"
                type="header"
            />
        </div>

        <div class="repetition">
            <div
                v-if="currentCard"
                class="content"
            >
                <div class="progressContainer">
                    <CustomText
                        class="sectionTitle"
                        :text="`Из раздела «${curSectionName}»`"
                        :size="isMobileAndTablet ? 'base' : 'xl'"
                    />
                    <ProgressBar
                        :completed="completedCount"
                        :total="initialTotal"
                    />
                </div>
                <ReviewCard
                    :card="currentCard"
                    :disabled="cardStore.isSubmitting"
                    :when-remember="handleRemember"
                    :when-forget="handleForget"
                />
            </div>

            <div
                v-else
                class="emptyContainer"
            >
                <IconSprite
                    name="checkCircle"
                    class="icon"
                />
                <CustomText
                    text="Все выучено!"
                    type="header"
                />
                <CustomText
                    class="emptyText"
                    text="На данный момент нет карточек для повторения"
                    size="lg"
                />
                <CustomButton
                    text="На главную"
                    size="200"
                    :when-click="handleGoHome"
                />
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .repetitionPage {
        display: flex;
        flex-direction: column;
        gap: var(--gap-6);
        flex: 1;
        width: 100%;
    }

    .repetitionHeader {
        display: flex;
        align-items: center;
        gap: var(--gap-4);
    }

    .repetition {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 1;
        width: 100%;

        .content {
            display: flex;
            flex-direction: column;
            gap: var(--gap-4);
            width: 100%;
            max-width: 35rem;

            .progressContainer {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: var(--gap-3);
                flex-wrap: wrap;

                .sectionTitle {
                    min-width: 0;
                    overflow-wrap: break-word;
                }
            }
        }

        .emptyContainer {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: var(--gap-6);
            min-height: 18rem;

            .icon {
                width: 4rem;
                height: 4rem;
                color: var(--bg-purple-300);
            }

            .emptyText {
                text-align: center;
            }
        }
    }
</style>
