<script setup lang="ts">
    import { computed, ref, useTemplateRef, watch } from 'vue';

    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomInput from '@/shared/ui/components/CustomInput.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import type { Card } from '@/domain';
    import { useCardStore } from '@/stores';

    interface Props {
        sectionId: string;
        card: Card | null;
        type: 'create' | 'update';
        whenClose: () => void;
    }

    const props = defineProps<Props>();

    const cardStore = useCardStore();
    const isTypeUpdate = computed(() => props.type === 'update');
    const cardForm = useTemplateRef('cardForm');

    const formData = ref({
        name: props.card?.name ?? '',
        text: props.card?.text ?? '',
    });

    watch(
        () => [props.type, props.card] as const,
        ([type, card]) => {
            if (type === 'create') {
                formData.value = { name: '', text: '' };
            } else {
                formData.value = {
                    name: card?.name ?? '',
                    text: card?.text ?? '',
                };
            }
        }
    );

    const handleClose = () => {
        formData.value = { name: '', text: '' };
        props.whenClose();
    };

    const submitForm = () => {
        cardForm.value?.requestSubmit();
    };

    const handleSubmit = async () => {
        const name = formData.value.name.trim();
        const text = formData.value.text.trim();
        if (!name || !text) return;

        let result = null;
        if (props.type === 'create') {
            result = await cardStore.createCard({
                sectionId: props.sectionId,
                name,
                text,
            });
        } else if (props.card) {
            result = await cardStore.updateCard(props.card.id, { name, text });
        }

        if (result) {
            handleClose();
        }
    };
</script>

<template>
    <div class="modal">
        <CustomText
            :text="isTypeUpdate ? 'Редактировать карточку' : 'Новая карточка'"
            size="lg"
        />
        <form
            ref="cardForm"
            class="cardForm"
            @submit.prevent="handleSubmit"
        >
            <CustomInput
                id="cardName"
                v-model="formData.name"
                type="text"
                placeholder="Название (например: А.С. Пушкин - Зимнее утро)"
                :disabled="cardStore.isSubmitting"
                required
            />
            <CustomInput
                id="cardText"
                v-model="formData.text"
                is-textarea
                type="text"
                placeholder="Текст для запоминания..."
                :disabled="cardStore.isSubmitting"
                required
            />
        </form>
        <div class="buttonsContainer">
            <CustomButton
                class="button"
                :disabled="cardStore.isSubmitting"
                :text="isTypeUpdate ? 'Сохранить' : 'Создать'"
                :when-click="submitForm"
            />
            <CustomButton
                class="button cancel"
                text="Отмена"
                theme="transparent"
                :shadow="false"
                :disabled="cardStore.isSubmitting"
                :when-click="handleClose"
            />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .modal {
        display: flex;
        flex-direction: column;
        gap: var(--gap-4);

        width: 100%;
        background-color: var(--bg-white);
        padding: var(--padding-6);
        border-radius: var(--radius-3xl);
        box-shadow: var(--shadow-lg);

        .cardForm {
            display: flex;
            flex-direction: column;
            gap: var(--gap-3);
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
