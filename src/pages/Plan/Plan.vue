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
    const selectedSectionId = ref<string | null>(null);

    const toDateKey = (ms: number): string => {
        const d = new Date(ms);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };

    const cards = computed(() => cardStore.plannedCards);

    const planSections = computed(() => {
        const counts = new Map<string, number>();
        for (const card of cards.value) {
            counts.set(card.sectionId, (counts.get(card.sectionId) ?? 0) + 1);
        }
        return sectionStore.sections
            .filter((s) => counts.has(s.id))
            .map((s) => ({ section: s, count: counts.get(s.id) ?? 0 }));
    });

    const filteredCards = computed(() =>
        cards.value.filter((card) => {
            if (
                selectedDateKey.value &&
                toDateKey(card.repeatInfo.nextRepeat) !== selectedDateKey.value
            ) {
                return false;
            }
            if (selectedSectionId.value && card.sectionId !== selectedSectionId.value) {
                return false;
            }
            return true;
        })
    );

    const handleToggleSectionFilter = (sectionId: string) => {
        selectedSectionId.value = selectedSectionId.value === sectionId ? null : sectionId;
    };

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

            <div
                v-if="planSections.length > 1"
                class="plan-section-filters"
                role="group"
                aria-label="Фильтр по разделам"
            >
                <button
                    type="button"
                    class="section-filter-chip all-chip"
                    :class="{ active: selectedSectionId === null }"
                    @click="selectedSectionId = null"
                >
                    <span>Все разделы</span>
                    <span class="chip-count">{{ cards.length }}</span>
                </button>
                <button
                    v-for="item in planSections"
                    :key="item.section.id"
                    type="button"
                    class="section-filter-chip"
                    :class="[
                        `sp-${item.section.color}`,
                        {
                            active: selectedSectionId === item.section.id,
                            dimmed:
                                selectedSectionId !== null && selectedSectionId !== item.section.id,
                        },
                    ]"
                    @click="handleToggleSectionFilter(item.section.id)"
                >
                    <span class="chip-name">{{ item.section.name }}</span>
                    <span class="chip-count">{{ item.count }}</span>
                </button>
            </div>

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

    .plan-section-filters {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 16px;
    }

    .section-filter-chip {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        max-width: 100%;
        padding: 6px 12px;
        font-family: var(--ui);
        font-size: 0.78rem;
        font-weight: 700;
        border: 2px solid var(--border);
        border-radius: 10px;
        box-shadow: 3px 3px 0 var(--shadow);
        transition:
            transform 0.14s ease,
            box-shadow 0.14s ease,
            opacity 0.16s ease;
        cursor: pointer;

        &:hover {
            box-shadow: 4px 4px 0 var(--shadow);
            transform: translate(-1px, -1px);
        }

        &.all-chip {
            color: var(--ink);
            background: var(--surface);

            &.active {
                color: var(--on-accent-1);
                background: var(--accent-1);
            }
        }

        &.active {
            outline: 2.5px solid var(--ink);
            outline-offset: 2px;
        }

        &.dimmed {
            opacity: 0.55;
        }
    }

    .chip-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 200px;
    }

    .chip-count {
        padding: 1px 6px;
        font-family: var(--mono);
        font-size: 0.68rem;
        background: rgb(0 0 0 / 16%);
        border-radius: 999px;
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
