<script setup lang="ts">
    import { computed, onMounted, ref } from 'vue';
    import { useRouter } from 'vue-router';

    import { REPETITION_PATH } from '@/app/routing/constants';

    import { useCardStore } from '@/stores';

    const cardStore = useCardStore();
    const router = useRouter();
    const curveLineRef = ref<SVGPathElement | null>(null);

    const dueCount = computed(() => cardStore.dueCards.length);
    const paddedDueCount = computed(() => String(dueCount.value).padStart(2, '0'));

    const cardsNoun = computed(() => {
        const n = dueCount.value % 100;
        if (n >= 11 && n <= 19) return 'карточек';
        const mod10 = n % 10;
        if (mod10 === 1) return 'карточку';
        if (mod10 >= 2 && mod10 <= 4) return 'карточки';
        return 'карточек';
    });

    const handleTransferToRepetition = () => router.push(REPETITION_PATH);

    onMounted(() => {
        const line = curveLineRef.value;
        if (!line || typeof line.getTotalLength !== 'function') return;
        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReducedMotion || typeof line.animate !== 'function') return;

        const len = line.getTotalLength();
        line.style.strokeDasharray = `${len}`;
        line.style.strokeDashoffset = `${len}`;
        line.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], {
            duration: 900,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
        });
    });
</script>

<template>
    <div class="recall-hero">
        <div class="recall-left">
            <div class="decay-stamp">
                <span class="pulse-dot" />
                <span>Срочно · след памяти угасает</span>
            </div>
            <h2 class="recall-title">Время повторить {{ dueCount }} {{ cardsNoun }}</h2>
            <div>
                <button
                    type="button"
                    class="btn-block"
                    @click="handleTransferToRepetition"
                >
                    Открыть повторение →
                </button>
            </div>
        </div>

        <div class="recall-right">
            <div class="chart-top">
                <span>Кривая Эббингауза · R(t) = e<sup>−t/S</sup></span>
                <span class="chart-count-badge">{{ paddedDueCount }}</span>
            </div>
            <svg
                viewBox="0 0 360 116"
                width="100%"
                height="114"
                fill="none"
                aria-hidden="true"
            >
                <line
                    x1="18"
                    y1="98"
                    x2="346"
                    y2="98"
                    stroke="var(--chart-grid)"
                    stroke-width="1"
                />
                <line
                    x1="18"
                    y1="12"
                    x2="18"
                    y2="98"
                    stroke="var(--chart-grid)"
                    stroke-width="1"
                />
                <line
                    x1="18"
                    y1="56"
                    x2="346"
                    y2="56"
                    stroke="var(--chart-grid)"
                    stroke-dasharray="3 4"
                />
                <path
                    d="M18 18 C 56 64, 108 86, 192 94 L 342 96"
                    stroke="var(--chart-fade)"
                    stroke-width="1.6"
                    stroke-dasharray="4 4"
                />
                <path
                    ref="curveLineRef"
                    d="M18 18 C 44 46, 70 62, 92 66 L 92 22 C 128 40, 166 50, 202 54 L 202 20 C 252 30, 300 36, 342 39"
                    stroke="var(--chart-line)"
                    stroke-width="2.8"
                    stroke-linecap="round"
                />
                <circle
                    cx="92"
                    cy="66"
                    r="5"
                    fill="#E83828"
                    stroke="#111214"
                    stroke-width="1.5"
                />
                <circle
                    cx="202"
                    cy="54"
                    r="5"
                    fill="#F2B705"
                    stroke="#111214"
                    stroke-width="1.5"
                />
                <circle
                    cx="342"
                    cy="39"
                    r="5"
                    fill="#C8F526"
                    stroke="#111214"
                    stroke-width="1.5"
                />
                <text
                    x="98"
                    y="75"
                    font-family="IBM Plex Mono"
                    font-size="9"
                    fill="#FF6B5B"
                >
                    1д
                </text>
                <text
                    x="208"
                    y="63"
                    font-family="IBM Plex Mono"
                    font-size="9"
                    fill="#F2B705"
                >
                    3д
                </text>
                <text
                    x="314"
                    y="31"
                    font-family="IBM Plex Mono"
                    font-size="9"
                    fill="#C8F526"
                >
                    7д
                </text>
            </svg>
            <div class="chart-legend">
                <span>— — без повторений</span>
                <span>━━ с повторениями Memento</span>
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .recall-hero {
        position: relative;
        display: grid;
        grid-template-columns: 1.12fr 1fr;
        margin-bottom: 34px;
        color: var(--on-accent-1);
        background: var(--accent-1);
        border: 2.5px solid var(--border);
        border-radius: 18px;
        box-shadow: 8px 8px 0 var(--hero-shadow);
        overflow: hidden;

        &::before {
            position: absolute;
            top: 0;
            right: 0;
            left: 0;
            z-index: 2;
            height: 5px;
            content: '';
            background: repeating-linear-gradient(
                90deg,
                var(--accent-2) 0 18px,
                transparent 18px 24px
            );
        }
    }

    .recall-left {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 20px;
        padding: 28px 30px;
    }

    .decay-stamp {
        display: inline-flex;
        align-items: center;
        align-self: flex-start;
        gap: 8px;
        padding: 4px 10px;
        color: var(--on-accent-2);
        font-family: var(--mono);
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        background: var(--accent-2);
        border: 1.5px solid var(--border);
        border-radius: 5px;
        transform: rotate(-1deg);
    }

    .pulse-dot {
        width: 7px;
        height: 7px;
        background: var(--accent-3);
        border-radius: 50%;
        animation: pulse 1.8s infinite;
    }

    @keyframes pulse {
        0%,
        100% {
            opacity: 1;
            transform: scale(1);
        }

        50% {
            opacity: 0.45;
            transform: scale(0.75);
        }
    }

    .recall-title {
        font-family: var(--display);
        font-size: clamp(1.55rem, 3vw, 2.35rem);
        font-weight: 900;
        line-height: 1.08;
        text-transform: uppercase;
    }

    .recall-right {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 10px;
        padding: 22px 24px;
        background: var(--chart-bg);
        border-left: 2.5px solid var(--border);
    }

    .chart-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        color: rgb(247 244 236 / 65%);
        font-family: var(--mono);
        font-size: 0.68rem;
        text-transform: uppercase;
    }

    .chart-count-badge {
        color: var(--accent-3);
        font-family: var(--display);
        font-size: 1.15rem;
        font-weight: 900;
    }

    .chart-legend {
        display: flex;
        justify-content: space-between;
        padding-top: 10px;
        color: rgb(247 244 236 / 56%);
        font-family: var(--mono);
        font-size: 0.66rem;
        border-top: 1px dashed var(--chart-grid);
    }

    @media (max-width: 768px) {
        .recall-hero {
            grid-template-columns: 1fr;
        }

        .recall-right {
            border-top: 2.5px solid var(--border);
            border-left: none;
        }
    }
</style>
