<script setup lang="ts">
    import { computed, onMounted, ref, watch } from 'vue';

    import CustomSelect, { type SelectOption } from '@/shared/ui/components/CustomSelect.vue';
    import SpringyInput from '@/shared/ui/components/SpringyInput.vue';

    import { useFlipModal } from '@/composables';
    import {
        buildInitialRepeatInfo,
        type Card,
        CARD_LEVEL_LIST,
        CARD_LEVELS,
        type CardLevel,
        FIRST_LEVEL,
        getCardLevelIntervalLabel,
        type SectionColor,
    } from '@/domain';
    import { useCardStore, useSectionStore } from '@/stores';

    interface Props {
        sectionId: string;
        card: Card | null;
        type: 'create' | 'update';
        triggerEl?: HTMLElement | null;
        whenClose: () => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        triggerEl: null,
    });

    const cardStore = useCardStore();
    const sectionStore = useSectionStore();
    const isTypeUpdate = computed(() => props.type === 'update');
    const curSection = computed(() => sectionStore.getSectionById(props.sectionId));
    const sectionColor = computed<SectionColor>(() => curSection.value?.color ?? 'blue');
    const sectionName = computed(() => curSection.value?.name ?? '');
    const dialogRef = ref<HTMLElement | null>(null);
    const nameInputRef = ref<InstanceType<typeof SpringyInput> | null>(null);

    const { isBackdropVisible, animateOpen, animateClose } = useFlipModal(dialogRef);

    const formData = ref<{
        name: string;
        text: string;
        initialLevel: CardLevel;
        isHiddenFromReview: boolean;
    }>({
        name: props.card?.name ?? '',
        text: props.card?.text ?? '',
        initialLevel: props.card?.repeatInfo.level ?? FIRST_LEVEL,
        isHiddenFromReview: Boolean(props.card?.isHiddenFromReview),
    });

    const nameError = ref(false);
    const textError = ref(false);
    const isShaking = ref(false);

    watch(
        () => [props.type, props.card] as const,
        ([type, card]) => {
            nameError.value = false;
            textError.value = false;
            if (type === 'create') {
                formData.value = {
                    name: '',
                    text: '',
                    initialLevel: FIRST_LEVEL,
                    isHiddenFromReview: false,
                };
            } else {
                formData.value = {
                    name: card?.name ?? '',
                    text: card?.text ?? '',
                    initialLevel: card?.repeatInfo.level ?? FIRST_LEVEL,
                    isHiddenFromReview: Boolean(card?.isHiddenFromReview),
                };
            }
        }
    );

    const stageOptions: SelectOption[] = CARD_LEVEL_LIST.map((level) => ({
        value: level,
        label: `Этап ${level} — ${getCardLevelIntervalLabel(level)}`,
        meta: level === FIRST_LEVEL ? '0%' : `${CARD_LEVELS[level].percent}%`,
    }));

    const handleSelectInitialLevel = (value: string | number) => {
        formData.value.initialLevel = Number(value) as CardLevel;
    };

    const initialLevelHint = computed(() => {
        const level = formData.value.initialLevel;
        if (level === FIRST_LEVEL) {
            return 'Карточка появится в повторении сразу как новая.';
        }
        return `Следующее повторение запланируется ${getCardLevelIntervalLabel(level)} (${CARD_LEVELS[level].percent}%).`;
    });

    const triggerShake = () => {
        isShaking.value = false;
        requestAnimationFrame(() => {
            isShaking.value = true;
            setTimeout(() => {
                isShaking.value = false;
            }, 360);
        });
    };

    const handleClose = () => {
        nameError.value = false;
        textError.value = false;
        animateClose(() => {
            formData.value = {
                name: '',
                text: '',
                initialLevel: FIRST_LEVEL,
                isHiddenFromReview: false,
            };
            props.whenClose();
        });
    };

    const handleSubmit = async () => {
        const name = formData.value.name.trim();
        const text = formData.value.text.trim();
        nameError.value = !name;
        textError.value = !text;

        if (!name || !text) {
            triggerShake();
            return;
        }

        let result = null;
        if (props.type === 'create') {
            result = await cardStore.createCard({
                sectionId: props.sectionId,
                name,
                text,
                isHiddenFromReview: formData.value.isHiddenFromReview,
                repeatInfo: buildInitialRepeatInfo(formData.value.initialLevel, Date.now()),
            });
        } else if (props.card) {
            result = await cardStore.updateCard(props.card.id, {
                name,
                text,
                isHiddenFromReview: formData.value.isHiddenFromReview,
            });
        }

        if (result) {
            handleClose();
        } else {
            triggerShake();
        }
    };

    onMounted(() => {
        void animateOpen(props.triggerEl);
        setTimeout(() => nameInputRef.value?.focus(), 80);
    });
</script>

<template>
    <div
        class="modal-backdrop card-modal-backdrop"
        :class="{ visible: isBackdropVisible }"
        role="dialog"
        aria-modal="true"
        :aria-label="isTypeUpdate ? 'Редактировать карточку' : 'Новая карточка'"
        @click.self="handleClose"
    >
        <div
            ref="dialogRef"
            class="dialog-box card-dialog-box"
            :class="[`sp-${sectionColor}`, { shake: isShaking }]"
        >
            <div
                class="dialog-head dialog-color-head"
                :class="`sp-${sectionColor}`"
            >
                <div class="dialog-head-titles">
                    <span
                        v-if="sectionName"
                        class="dialog-section-tag"
                    >
                        {{ sectionName }}
                    </span>
                    <h2>{{ isTypeUpdate ? 'Редактировать карточку' : 'Новая карточка' }}</h2>
                </div>
                <button
                    type="button"
                    class="btn-outline close-btn"
                    aria-label="Закрыть окно"
                    @click="handleClose"
                >
                    ✕
                </button>
            </div>

            <form
                class="dialog-form-body"
                novalidate
                @submit.prevent="handleSubmit"
            >
                <div
                    class="f-row"
                    :class="{ 'has-error': nameError }"
                >
                    <label for="cardName">НАЗВАНИЕ КАРТОЧКИ</label>
                    <SpringyInput
                        id="cardName"
                        ref="nameInputRef"
                        v-model="formData.name"
                        type="text"
                        placeholder="Например: А.С. Пушкин — Зимнее утро"
                        :disabled="cardStore.isSubmitting"
                        @input="nameError = false"
                    />
                    <div
                        v-if="nameError"
                        class="field-err"
                        role="alert"
                    >
                        Укажите заголовок карточки
                    </div>
                </div>

                <div
                    class="f-row f-row-text"
                    :class="{ 'has-error': textError }"
                >
                    <label for="cardText">ТЕКСТ ДЛЯ ЗАПОМИНАНИЯ</label>
                    <SpringyInput
                        id="cardText"
                        v-model="formData.text"
                        multiline
                        placeholder="Текст, формула или определение…"
                        :disabled="cardStore.isSubmitting"
                        @input="textError = false"
                    />
                    <div
                        v-if="textError"
                        class="field-err"
                        role="alert"
                    >
                        Добавьте текст, который нужно запомнить
                    </div>
                </div>

                <div
                    v-if="!isTypeUpdate"
                    class="f-row"
                >
                    <label for="cardInitialLevel">НАЧАЛЬНЫЙ ЭТАП</label>
                    <CustomSelect
                        id="cardInitialLevel"
                        :model-value="formData.initialLevel"
                        :options="stageOptions"
                        aria-label="Начальный этап"
                        :disabled="cardStore.isSubmitting"
                        @update:model-value="handleSelectInitialLevel"
                    />
                    <p class="stage-hint">{{ initialLevelHint }}</p>
                </div>

                <div class="f-row">
                    <label class="toggle-row">
                        <input
                            v-model="formData.isHiddenFromReview"
                            type="checkbox"
                            class="toggle-checkbox"
                            :disabled="cardStore.isSubmitting"
                        />
                        <span
                            class="toggle-track"
                            aria-hidden="true"
                        >
                            <span class="toggle-knob" />
                        </span>
                        <span class="toggle-label">Скрыть карточку от повторения</span>
                    </label>
                </div>

                <div class="dialog-actions">
                    <button
                        type="submit"
                        class="btn-block"
                        :disabled="cardStore.isSubmitting"
                    >
                        {{ isTypeUpdate ? 'Сохранить' : 'Создать' }}
                    </button>
                    <button
                        type="button"
                        class="btn-outline"
                        :disabled="cardStore.isSubmitting"
                        @click="handleClose"
                    >
                        Отмена
                    </button>
                </div>
            </form>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .card-dialog-box {
        padding: 0;
        color: var(--ink);
        background: var(--surface);
        box-shadow: 9px 9px 0 var(--sp-bg, var(--shadow));
        overflow-x: hidden;
    }

    .dialog-color-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 0;
        padding: 20px 28px 18px;
        border-bottom: 4px dashed var(--border);
    }

    .dialog-head-titles {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;

        h2 {
            font-family: var(--display);
            font-size: 1.26rem;
            font-weight: 800;
            line-height: 1.2;
            text-transform: uppercase;
        }
    }

    .dialog-section-tag {
        align-self: flex-start;
        max-width: 100%;
        padding: 2px 8px;
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        background: color-mix(in srgb, var(--sp-ink, currentColor) 16%, transparent);
        border-radius: 5px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .dialog-form-body {
        padding: 22px 28px 28px;
    }

    .close-btn {
        flex-shrink: 0;
        padding: 6px 11px;
        color: var(--ink);
        background: var(--surface);
    }

    .stage-hint {
        margin-top: 6px;
        color: var(--muted);
        font-size: 0.78rem;
        line-height: 1.4;
    }

    .toggle-row {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        margin-top: 2px;
        cursor: pointer;
        user-select: none;
    }

    .toggle-checkbox {
        position: absolute;
        width: 1px;
        height: 1px;
        opacity: 0;
        pointer-events: none;
    }

    .toggle-track {
        position: relative;
        display: inline-flex;
        flex-shrink: 0;
        align-items: center;
        width: 40px;
        height: 22px;
        padding: 2px;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 999px;
        transition: background-color 0.2s ease;
    }

    .toggle-knob {
        width: 14px;
        height: 14px;
        background: var(--ink);
        border-radius: 50%;
        transition: transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .toggle-checkbox:checked + .toggle-track {
        background: var(--accent-3);

        .toggle-knob {
            background: var(--on-accent-3);
            transform: translateX(18px);
        }
    }

    .toggle-label {
        color: var(--ink);
        font-family: var(--ui);
        font-size: 0.86rem;
        font-weight: 600;
        letter-spacing: 0.01em;
        text-transform: none;
    }

    @media (max-width: 768px) {
        .card-modal-backdrop {
            padding: max(12px, env(safe-area-inset-top, 0px)) 12px
                max(12px, env(safe-area-inset-bottom, 0px));
        }

        .card-dialog-box {
            display: flex;
            flex-direction: column;
            width: 100%;
            height: calc(
                100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)
            );
            max-height: calc(
                100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)
            );
            box-shadow: 6px 6px 0 var(--sp-bg, var(--shadow));
            overflow: hidden;
        }

        .dialog-color-head {
            flex-shrink: 0;
            padding: 15px 16px 13px;

            h2 {
                font-size: 1.04rem;
            }
        }

        .dialog-form-body {
            display: flex;
            flex: 1 1 auto;
            flex-direction: column;
            min-height: 0;
            padding: 16px;
            overflow-y: auto;
        }

        .f-row {
            flex-shrink: 0;
        }

        .f-row-text {
            display: flex;
            flex: 1 1 auto;
            flex-direction: column;
            min-height: 140px;

            :deep(.springy-field) {
                display: flex;
                flex: 1 1 auto;
                flex-direction: column;
                min-height: 0;
            }

            :deep(.springy-native) {
                flex: 1 1 auto;
                height: 100%;
                min-height: 110px;
                resize: none;
            }
        }

        .dialog-actions {
            flex-shrink: 0;
            margin-top: auto;
            padding-top: 8px;
        }
    }
</style>
