<script setup lang="ts">
    import { computed, onMounted, ref, watch } from 'vue';

    import SpringyInput from '@/shared/ui/components/SpringyInput.vue';

    import { useFlipModal } from '@/composables';
    import { type Section, SECTION_COLORS, type SectionColor } from '@/domain';
    import { useSectionStore } from '@/stores';

    interface Props {
        section: Section | null;
        type: 'create' | 'update';
        triggerEl?: HTMLElement | null;
        whenClose: () => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        triggerEl: null,
    });

    const DEFAULT_SECTION_COLOR: SectionColor = SECTION_COLORS[0];

    const SECTION_COLOR_LABELS: Record<SectionColor, string> = {
        blue: 'Кобальт',
        green: 'Морской тил',
        orange: 'Мандарин',
        purple: 'Слива',
        yellow: 'Жёлтый',
        olive: 'Олива',
        burgundy: 'Бордо',
        pink: 'Графитовый',
    };

    const sectionStore = useSectionStore();
    const dialogRef = ref<HTMLElement | null>(null);
    const nameInputRef = ref<InstanceType<typeof SpringyInput> | null>(null);
    const hasError = ref(false);
    const isShaking = ref(false);

    const { isBackdropVisible, animateOpen, animateClose } = useFlipModal(dialogRef);

    const formData = ref<{ name: string; color: SectionColor; isHiddenFromReview: boolean }>({
        name: props.section?.name ?? '',
        color: props.section?.color ?? DEFAULT_SECTION_COLOR,
        isHiddenFromReview: Boolean(props.section?.isHiddenFromReview),
    });

    watch(
        () => [props.type, props.section] as const,
        ([type, section]) => {
            hasError.value = false;
            if (type === 'create') {
                formData.value = {
                    name: '',
                    color: DEFAULT_SECTION_COLOR,
                    isHiddenFromReview: false,
                };
            } else {
                formData.value = {
                    name: section?.name ?? '',
                    color: section?.color ?? DEFAULT_SECTION_COLOR,
                    isHiddenFromReview: Boolean(section?.isHiddenFromReview),
                };
            }
        }
    );

    const isTypeUpdate = computed(() => props.type === 'update');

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
        hasError.value = false;
        animateClose(() => {
            formData.value = { name: '', color: DEFAULT_SECTION_COLOR, isHiddenFromReview: false };
            props.whenClose();
        });
    };

    const handleSubmit = async () => {
        const name = formData.value.name.trim();
        if (!name) {
            hasError.value = true;
            triggerShake();
            return;
        }

        const payload = {
            name,
            color: formData.value.color,
            isHiddenFromReview: formData.value.isHiddenFromReview,
        };

        let result = null;
        if (props.type === 'create') {
            result = await sectionStore.createSection(payload);
        } else if (props.section) {
            result = await sectionStore.updateSection(props.section.id, payload);
        }

        if (result) {
            handleClose();
        } else {
            triggerShake();
        }
    };

    const handleSelectColor = (color: SectionColor) => {
        formData.value.color = color;
    };

    onMounted(() => {
        void animateOpen(props.triggerEl);
        setTimeout(() => nameInputRef.value?.focus(), 80);
    });
</script>

<template>
    <div
        class="modal-backdrop"
        :class="{ visible: isBackdropVisible }"
        role="dialog"
        aria-modal="true"
        :aria-label="isTypeUpdate ? 'Редактировать раздел' : 'Новый раздел'"
        @click.self="handleClose"
    >
        <div
            ref="dialogRef"
            class="dialog-box section-dialog-box"
            :class="[`sp-${formData.color}`, { shake: isShaking }]"
        >
            <div
                class="dialog-head dialog-color-head"
                :class="`sp-${formData.color}`"
            >
                <div class="dialog-head-titles">
                    <span class="dialog-section-tag">
                        {{ SECTION_COLOR_LABELS[formData.color] }}
                    </span>
                    <h2>{{ isTypeUpdate ? 'Редактировать раздел' : 'Новый раздел' }}</h2>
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
                    :class="{ 'has-error': hasError }"
                >
                    <label for="sectionName">НАЗВАНИЕ РАЗДЕЛА</label>
                    <SpringyInput
                        id="sectionName"
                        ref="nameInputRef"
                        v-model="formData.name"
                        type="text"
                        placeholder="Например: Системный дизайн"
                        :disabled="sectionStore.isSubmitting"
                        @input="hasError = false"
                    />
                    <div
                        v-if="hasError"
                        class="field-err"
                        role="alert"
                    >
                        Название не может быть пустым
                    </div>
                </div>

                <div class="f-row color-row">
                    <label class="color-label">ЦВЕТ КОРЕШКА</label>
                    <div class="color-picker">
                        <button
                            v-for="color in SECTION_COLORS"
                            :key="color"
                            type="button"
                            class="color-dot"
                            :class="[`sp-${color}`, { selected: color === formData.color }]"
                            :title="SECTION_COLOR_LABELS[color]"
                            :aria-label="`Цвет: ${SECTION_COLOR_LABELS[color]}`"
                            :aria-pressed="color === formData.color"
                            @click="handleSelectColor(color)"
                        />
                    </div>
                </div>

                <div class="f-row">
                    <label class="toggle-row">
                        <input
                            v-model="formData.isHiddenFromReview"
                            type="checkbox"
                            class="toggle-checkbox"
                            :disabled="sectionStore.isSubmitting"
                        />
                        <span
                            class="toggle-track"
                            aria-hidden="true"
                        >
                            <span class="toggle-knob" />
                        </span>
                        <span class="toggle-label">Скрыть раздел от повторения</span>
                    </label>
                </div>

                <div class="dialog-actions">
                    <button
                        type="submit"
                        class="btn-block"
                        :disabled="sectionStore.isSubmitting"
                    >
                        {{ isTypeUpdate ? 'Сохранить' : 'Создать' }}
                    </button>
                    <button
                        type="button"
                        class="btn-outline"
                        :disabled="sectionStore.isSubmitting"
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
    .section-dialog-box {
        padding: 0;
        color: var(--ink);
        background: var(--surface);
        box-shadow: 9px 9px 0 var(--sp-bg, var(--shadow));
        overflow-x: hidden;
        transition: box-shadow 0.22s ease;
    }

    .dialog-color-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 0;
        padding: 20px 28px 18px;
        border-bottom: 4px dashed var(--border);
        transition:
            background-color 0.22s ease,
            color 0.22s ease;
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
        padding: 2px 8px;
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        background: color-mix(in srgb, var(--sp-ink, currentColor) 16%, transparent);
        border-radius: 5px;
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

    @media (max-width: 768px) {
        .section-dialog-box {
            box-shadow: 6px 6px 0 var(--sp-bg, var(--shadow));
        }

        .dialog-color-head {
            padding: 15px 16px 13px;

            h2 {
                font-size: 1.04rem;
            }
        }

        .dialog-form-body {
            padding: 16px;
        }
    }

    .color-row {
        margin-top: 20px;
    }

    .color-label {
        margin-bottom: 12px !important;
    }

    .color-picker {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        padding-top: 2px;
    }

    .color-dot {
        width: 42px;
        height: 42px;
        border: 2.5px solid var(--border);
        border-radius: 10px;
        transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                transform: scale(1.08);
            }
        }

        &.selected {
            box-shadow:
                0 0 0 3px var(--surface),
                0 0 0 5.5px var(--ink);
            transform: scale(1.08);
        }
    }

    .toggle-row {
        display: inline-flex !important;
        align-items: center;
        gap: 12px;
        margin-bottom: 0 !important;
        cursor: pointer;
        user-select: none;
    }

    .toggle-checkbox {
        position: absolute;
        width: 1px !important;
        height: 1px;
        opacity: 0;
        pointer-events: none;
    }

    .toggle-track {
        position: relative;
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
        width: 42px;
        height: 24px;
        padding: 2px;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 999px;
        transition: background-color 0.22s ease;
    }

    .toggle-knob {
        width: 16px;
        height: 16px;
        background: var(--ink);
        border-radius: 50%;
        transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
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
        font-family: var(--sans);
        font-size: 0.94rem;
        font-weight: 500;
        text-transform: none;
    }
</style>
