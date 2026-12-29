<script setup lang="ts">
    interface Props {
        mode: 'loading' | 'error';
        title: string;
        description?: string;
        actionLabel?: string;
        secondaryActionLabel?: string;
        isBusy?: boolean;
    }

    withDefaults(defineProps<Props>(), {
        description: undefined,
        actionLabel: 'Повторить',
        secondaryActionLabel: undefined,
        isBusy: false,
    });

    const emit = defineEmits<{
        retry: [];
        secondary: [];
    }>();
</script>

<template>
    <div class="empty-page-wrap">
        <div
            class="state-card"
            :class="`is-${mode}`"
            :role="mode === 'error' ? 'alert' : 'status'"
        >
            <div
                v-if="mode === 'loading'"
                class="state-spinner"
                aria-hidden="true"
            />
            <div
                v-else
                class="pill overdue state-pill"
            >
                НЕТ СВЯЗИ
            </div>
            <h2>{{ title }}</h2>
            <p v-if="description">{{ description }}</p>
            <div
                v-if="mode === 'error'"
                class="state-actions"
            >
                <button
                    type="button"
                    class="btn-block"
                    :disabled="isBusy"
                    @click="emit('retry')"
                >
                    {{ isBusy ? 'Повторная загрузка…' : actionLabel }}
                </button>
                <button
                    v-if="secondaryActionLabel"
                    type="button"
                    class="btn-outline"
                    :disabled="isBusy"
                    @click="emit('secondary')"
                >
                    {{ secondaryActionLabel }}
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .state-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        width: min(520px, 100%);
        padding: 36px 24px;
        text-align: center;
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: var(--radius);
        box-shadow: 6px 6px 0 var(--shadow);

        h2 {
            font-family: var(--display);
            font-size: clamp(1rem, 2.2vw, 1.3rem);
            font-weight: 700;
        }

        p {
            max-width: 420px;
            color: var(--muted);
            font-size: 0.92rem;
            line-height: 1.48;
        }
    }

    .state-pill {
        padding: 4px 10px;
        font-size: 0.72rem;
    }

    .state-spinner {
        width: 30px;
        height: 30px;
        border: 3px solid var(--surface-soft);
        border-top-color: var(--accent-2);
        border-radius: 50%;
        animation: state-spin 0.8s linear infinite;
    }

    .state-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
        margin-top: 4px;
    }

    @keyframes state-spin {
        to {
            transform: rotate(360deg);
        }
    }

    @media (max-width: 768px) {
        .state-card {
            padding: 26px 18px;
        }
    }
</style>
