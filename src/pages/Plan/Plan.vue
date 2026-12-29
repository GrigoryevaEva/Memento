<script setup lang="ts">
    import { computed, ref } from 'vue';
    import { useRouter } from 'vue-router';

    import { HOME_PATH, REPETITION_PATH } from '@/app/routing/constants';

    import DataStateCard from '@/shared/ui/components/DataStateCard.vue';

    import { useAuthStore, useCardStore, useSectionStore } from '@/stores';

    import PlanCard from './components/Card.vue';
    import PlanCalendar from './components/PlanCalendar.vue';

    const authStore = useAuthStore();
    const sectionStore = useSectionStore();
    const cardStore = useCardStore();
    const router = useRouter();

    const isInitialLoading = computed(
        () => authStore.isLoadingData && sectionStore.isEmpty && cardStore.isEmpty
    );
    const hasInitialError = computed(
        () => Boolean(authStore.dataError) && sectionStore.isEmpty && cardStore.isEmpty
    );

    const selectedDateKey = ref<string | null>(null);

    const toDateKey = (ms: number): string => {
        const d = new Date(ms);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };

    const cards = computed(() => cardStore.plannedCards);

    const filteredCards = computed(() => {
        if (!selectedDateKey.value) return cards.value;
        return cards.value.filter(
            (card) => toDateKey(card.repeatInfo.nextRepeat) === selectedDateKey.value
        );
    });

    const handleTransferToHome = () => router.push(HOME_PATH);
    const handleTransferToRepetition = () => router.push(REPETITION_PATH);
</script>

<template>
    <div class="plan-page">
        <div class="sec-bar">
            <h1>План повторений</h1>
            <button
                v-if="cardStore.hasDueCards"
                type="button"
                class="btn-block"
                @click="handleTransferToRepetition"
            >
                Повторить сейчас →
            </button>
        </div>

        <DataStateCard
            v-if="isInitialLoading"
            mode="loading"
            title="Загружаем план…"
            description="Собираем расписание ближайших повторений."
        />

        <DataStateCard
            v-else-if="hasInitialError"
            mode="error"
            title="Не удалось загрузить план"
            :description="authStore.dataError ?? undefined"
            :is-busy="authStore.isLoadingData"
            @retry="authStore.loadUserData()"
        />

        <div
            v-else-if="!cards.length"
            class="empty-page-wrap"
        >
            <div class="empty-box">
                <h2>Нет запланированных повторений</h2>
                <p>Как только вы пройдёте первое повторение карточек, здесь появится расписание.</p>
                <button
                    type="button"
                    class="btn-block"
                    @click="handleTransferToHome"
                >
                    На главную →
                </button>
            </div>
        </div>

        <template v-else>
            <PlanCalendar
                :cards="cards"
                :selected-date-key="selectedDateKey"
                @select-date="selectedDateKey = $event"
            />

            <div class="plan-list">
                <PlanCard
                    v-for="card in filteredCards"
                    :key="card.id"
                    :card="card"
                />
            </div>
        </template>
    </div>
</template>

<style scoped lang="scss">
    .plan-page {
        width: 100%;
        max-width: 820px;
        margin: 0 auto;
    }

    .sec-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 18px;

        h1 {
            font-family: var(--display);
            font-size: clamp(1.38rem, 2.5vw, 2rem);
            font-weight: 900;
            text-transform: uppercase;
        }
    }

    .plan-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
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
        .plan-page {
            display: flex;
            flex: 1 0 auto;
            flex-direction: column;
            min-height: 100%;
            padding-top: 14px;
        }

        .empty-box {
            padding: 28px 18px;
        }
    }
</style>
