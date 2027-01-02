<script setup lang="ts">
    import { computed, onBeforeUnmount, watch } from 'vue';

    import { useAppUpdate } from '@/composables';

    const { currentVersion, currentReleaseNotes, isReleaseNotesOpen, closeReleaseNotes } =
        useAppUpdate();

    const items = computed(() =>
        currentReleaseNotes.length > 0
            ? currentReleaseNotes
            : ['Улучшена стабильность и производительность приложения.']
    );

    const handleKeydown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && isReleaseNotesOpen.value) {
            closeReleaseNotes();
        }
    };

    watch(
        isReleaseNotesOpen,
        (open) => {
            if (typeof window === 'undefined') return;
            if (open) {
                window.addEventListener('keydown', handleKeydown);
            } else {
                window.removeEventListener('keydown', handleKeydown);
            }
        },
        { immediate: true }
    );

    onBeforeUnmount(() => {
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', handleKeydown);
        }
    });
</script>

<template>
    <Teleport to="body">
        <Transition name="modal-fade">
            <div
                v-if="isReleaseNotesOpen"
                class="release-backdrop"
                role="dialog"
                aria-modal="true"
                aria-labelledby="releaseNotesTitle"
                @click.self="closeReleaseNotes"
            >
                <div class="release-modal">
                    <div class="release-head">
                        <div
                            class="release-stripe"
                            aria-hidden="true"
                        />
                        <div class="release-head-inner">
                            <div class="release-head-text">
                                <div class="release-meta">
                                    <span class="release-badge">ЧТО НОВОГО</span>
                                    <span class="release-version">v{{ currentVersion }}</span>
                                </div>
                                <h2
                                    id="releaseNotesTitle"
                                    class="release-title"
                                >
                                    Memento обновился
                                </h2>
                            </div>
                            <button
                                type="button"
                                class="release-close-btn"
                                aria-label="Закрыть окно изменений"
                                @click="closeReleaseNotes"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    <div class="release-body">
                        <ul class="release-list">
                            <li
                                v-for="(item, idx) in items"
                                :key="idx"
                                class="release-item"
                            >
                                <span
                                    class="release-dot"
                                    aria-hidden="true"
                                />
                                <span>{{ item }}</span>
                            </li>
                        </ul>
                    </div>

                    <div class="release-footer">
                        <button
                            type="button"
                            class="release-ok-btn"
                            @click="closeReleaseNotes"
                        >
                            Понятно →
                        </button>
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped lang="scss">
    .release-backdrop {
        position: fixed;
        z-index: 650;
        inset: 0;
        display: grid;
        place-items: center;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 14px
            calc(14px + env(safe-area-inset-bottom, 0px));
        background: rgb(14 15 18 / 60%);
        backdrop-filter: blur(6px);
    }

    .release-modal {
        display: flex;
        flex-direction: column;
        width: min(460px, 100%);
        max-height: calc(
            100dvh - 28px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)
        );
        color: var(--ink);
        background: var(--surface);
        border: 2.5px solid var(--border);
        border-radius: 18px;
        box-shadow: 6px 6px 0 var(--hero-shadow);
        overflow: hidden;
    }

    .release-head {
        flex-shrink: 0;
        color: var(--on-accent-1);
        background: var(--accent-1);
        border-bottom: 2px dashed var(--border);
    }

    .release-stripe {
        height: 6px;
        background: repeating-linear-gradient(90deg, var(--accent-2) 0 18px, transparent 18px 26px);
    }

    .release-head-inner {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        padding: 16px;
    }

    .release-head-text {
        min-width: 0;
    }

    .release-meta {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .release-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 9px;
        color: var(--on-accent-3);
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        background: var(--accent-3);
        border: 2px solid #111214;
        border-radius: 7px;
    }

    .release-version {
        font-family: var(--mono);
        font-size: 0.78rem;
        font-weight: 700;
        opacity: 0.85;
    }

    .release-title {
        margin: 10px 0 0;
        font-family: var(--display);
        font-size: 1.15rem;
        font-weight: 900;
        line-height: 1.15;
        text-transform: uppercase;
    }

    .release-close-btn {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 32px;
        height: 32px;
        color: var(--ink);
        font-size: 0.95rem;
        font-weight: 700;
        background: var(--surface);
        border: 2px solid #111214;
        border-radius: 50%;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                color: var(--on-accent-2);
                background: var(--accent-2);
            }
        }
    }

    .release-body {
        flex: 1 1 auto;
        min-height: 0;
        padding: 16px;
        overflow-y: auto;
        scrollbar-width: thin;
        -webkit-overflow-scrolling: touch;

        &::-webkit-scrollbar {
            display: block;
            width: 6px;
        }

        &::-webkit-scrollbar-thumb {
            background: var(--border);
            border-radius: 999px;
        }
    }

    .release-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .release-item {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        color: var(--ink);
        font-family: var(--sans);
        font-size: 0.9rem;
        line-height: 1.45;
    }

    .release-dot {
        flex-shrink: 0;
        width: 8px;
        height: 8px;
        margin-top: 7px;
        background: var(--accent-2);
        border-radius: 50%;
    }

    .release-footer {
        display: flex;
        justify-content: flex-end;
        flex-shrink: 0;
        padding: 12px 16px;
        background: var(--canvas);
        border-top: 2px solid var(--border);
    }

    .release-ok-btn {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        padding: 9px 18px;
        color: var(--on-accent-3);
        font-family: var(--ui);
        font-size: 0.84rem;
        font-weight: 700;
        text-transform: uppercase;
        background: var(--accent-3);
        border: 2px solid var(--border);
        border-radius: 10px;
        box-shadow: 3px 3px 0 var(--shadow);
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                transform: translate(-1px, -1px);
                box-shadow: 4px 4px 0 var(--shadow);
            }
        }

        &:active {
            transform: translate(1px, 1px);
            box-shadow: 1px 1px 0 var(--shadow);
        }
    }
</style>
