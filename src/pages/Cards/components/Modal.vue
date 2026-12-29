<script setup lang="ts">
    import { computed, onMounted, ref, watch } from 'vue';

    import SpringyInput from '@/shared/ui/components/SpringyInput.vue';

    import { useFlipModal } from '@/composables';
    import type { Card } from '@/domain';
    import { useCardStore } from '@/stores';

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
    const isTypeUpdate = computed(() => props.type === 'update');
    const dialogRef = ref<HTMLElement | null>(null);
    const nameInputRef = ref<InstanceType<typeof SpringyInput> | null>(null);

    const { isBackdropVisible, animateOpen, animateClose } = useFlipModal(dialogRef);

    const formData = ref({
        name: props.card?.name ?? '',
        text: props.card?.text ?? '',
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
                formData.value = { name: '', text: '' };
            } else {
                formData.value = {
                    name: card?.name ?? '',
                    text: card?.text ?? '',
                };
            }
        }
    );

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
            formData.value = { name: '', text: '' };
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
            });
        } else if (props.card) {
            result = await cardStore.updateCard(props.card.id, { name, text });
        }

        if (result) {
            handleClose();
        }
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
        :aria-label="isTypeUpdate ? 'Редактировать карточку' : 'Новая карточка'"
        @click.self="handleClose"
    >
        <div
            ref="dialogRef"
            class="dialog-box"
            :class="{ shake: isShaking }"
        >
            <div class="dialog-head">
                <h2>{{ isTypeUpdate ? 'Редактировать карточку' : 'Новая карточка' }}</h2>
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
                    class="f-row"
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
    .close-btn {
        padding: 6px 11px;
    }
</style>
