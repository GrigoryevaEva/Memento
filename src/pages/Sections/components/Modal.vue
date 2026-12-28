<script setup lang="ts">
    import { computed, ref, useTemplateRef, watch } from 'vue';

    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomInput from '@/shared/ui/components/CustomInput.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import { type Section, SECTION_COLORS, type SectionColor } from '@/domain';
    import { useSectionStore } from '@/stores';

    interface Props {
        section: Section | null;
        type: 'create' | 'update';
        whenClose: () => void;
    }

    const props = defineProps<Props>();

    const sectionStore = useSectionStore();
    const sectionForm = useTemplateRef('sectionForm');

    const formData = ref<{ name: string; color: SectionColor }>({
        name: props.section?.name ?? '',
        color: props.section?.color ?? SECTION_COLORS[0],
    });

    watch(
        () => [props.type, props.section] as const,
        ([type, section]) => {
            if (type === 'create') {
                formData.value = { name: '', color: SECTION_COLORS[0] };
            } else {
                formData.value = {
                    name: section?.name ?? '',
                    color: section?.color ?? SECTION_COLORS[0],
                };
            }
        }
    );

    const isTypeUpdate = computed(() => props.type === 'update');

    const handleClose = () => {
        formData.value = { name: '', color: SECTION_COLORS[0] };
        props.whenClose();
    };

    const submitForm = () => {
        sectionForm.value?.requestSubmit();
    };

    const handleSubmit = async () => {
        const name = formData.value.name.trim();
        if (!name) return;

        const payload = {
            name,
            color: formData.value.color,
        };

        let result = null;
        if (props.type === 'create') {
            result = await sectionStore.createSection(payload);
        } else if (props.section) {
            result = await sectionStore.updateSection(props.section.id, payload);
        }

        if (result) {
            handleClose();
        }
    };

    const handleSelectColor = (color: SectionColor) => {
        formData.value.color = color;
    };
</script>

<template>
    <div class="modal">
        <CustomText
            :text="isTypeUpdate ? 'Редактировать раздел' : 'Новый раздел'"
            size="lg"
        />
        <form
            ref="sectionForm"
            @submit.prevent="handleSubmit"
        >
            <CustomInput
                id="sectionName"
                v-model="formData.name"
                type="text"
                placeholder="Название раздела"
                :disabled="sectionStore.isSubmitting"
                required
            />
        </form>
        <div class="colorContainer">
            <CustomText
                class="label"
                text="Цвет:"
                size="sm"
            />
            <div class="colorTile">
                <button
                    v-for="color in SECTION_COLORS"
                    :key="color"
                    type="button"
                    class="color"
                    :aria-label="`Цвет ${color}`"
                    :aria-pressed="color === formData.color"
                    :class="{
                        [color]: true,
                        select: color === formData.color,
                    }"
                    @click="handleSelectColor(color)"
                ></button>
            </div>
        </div>
        <div class="buttonsContainer">
            <CustomButton
                class="button"
                :disabled="sectionStore.isSubmitting"
                :text="isTypeUpdate ? 'Сохранить' : 'Создать'"
                :when-click="submitForm"
            />
            <CustomButton
                class="button cancel"
                text="Отмена"
                theme="transparent"
                :shadow="false"
                :disabled="sectionStore.isSubmitting"
                :when-click="handleClose"
            />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .modal {
        display: flex;
        flex-direction: column;
        gap: var(--gap-5);

        width: 100%;
        background-color: var(--bg-white);
        padding: var(--padding-6);
        border-radius: var(--radius-3xl);
        box-shadow: var(--shadow-lg);

        .colorContainer {
            display: flex;
            flex-direction: column;
            gap: var(--gap-2);

            .label {
                color: var(--text-purple-650);
            }

            .colorTile {
                display: flex;
                gap: var(--gap-2);
                flex-wrap: wrap;

                .color {
                    width: 3rem;
                    height: 3rem;
                    border-radius: var(--radius-full);
                    border: 4px solid transparent;
                    transition:
                        border-color 0.15s,
                        transform 0.15s;

                    &:hover {
                        transform: scale(1.06);
                    }
                }

                $colors: 'purple', 'pink', 'blue', 'green', 'yellow', 'orange';
                @each $color in $colors {
                    .#{$color} {
                        background-color: var(--bg-#{$color}-200);
                    }
                }

                .select {
                    border-color: var(--border-purple-400);
                }
            }
        }

        .buttonsContainer {
            display: flex;
            gap: var(--gap-3);
            flex-wrap: wrap;

            .button {
                border-radius: var(--radius-3xl);
                padding: var(--padding-3) var(--padding-5);
            }

            .cancel {
                border: 2px var(--border-purple-200) solid;
            }
        }
    }
</style>
