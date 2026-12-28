<script setup lang="ts">
    import { computed } from 'vue';
    import { useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import IconSprite from '@/shared/ui/assets/icons/IconSprite.vue';
    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import { useCardStore } from '@/stores';

    import PlanCard from './components/Card.vue';

    const cardStore = useCardStore();
    const router = useRouter();

    const handleTransferToHome = () => router.push(HOME_PATH);

    const cards = computed(() => cardStore.plannedCards);
</script>

<template>
    <div class="planPage">
        <div class="planHeader">
            <CustomButton
                theme="transparent"
                :shadow="false"
                icon="arrowLeft"
                aria-label="На главную"
                :when-click="handleTransferToHome"
            />
            <CustomText
                text="План повторений"
                type="header"
            />
        </div>

        <div
            v-if="!cards.length"
            class="emptyContainer"
        >
            <IconSprite
                name="checkCircle"
                class="icon"
            />
            <CustomText
                class="emptyText"
                text="Нет запланированных повторений"
                size="lg"
            />
            <CustomButton
                text="На главную"
                size="200"
                :when-click="handleTransferToHome"
            />
        </div>

        <div
            v-else
            class="cardsTile"
        >
            <PlanCard
                v-for="card in cards"
                :key="card.id"
                :card="card"
            />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .planPage {
        display: flex;
        flex-direction: column;
        gap: var(--gap-6);
        flex: 1;
        width: 100%;
    }

    .planHeader {
        display: flex;
        align-items: center;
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
    }

    .cardsTile {
        display: flex;
        flex-direction: column;
        gap: var(--gap-4);
        width: 100%;
    }
</style>
