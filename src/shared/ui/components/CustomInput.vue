<script setup lang="ts">
    import CustomText from './CustomText.vue';

    interface Props {
        id: string;
        modelValue: string;
        type?: string;
        placeholder?: string;
        required?: boolean;
        label?: string;
        isTextarea?: boolean;
        autocomplete?: string;
        minlength?: number;
        disabled?: boolean;
    }

    const props = withDefaults(defineProps<Props>(), {
        type: 'text',
        placeholder: '',
        required: false,
        label: undefined,
        isTextarea: false,
        autocomplete: undefined,
        minlength: undefined,
        disabled: false,
    });

    const emit = defineEmits<{
        (e: 'update:modelValue', value: string): void;
    }>();

    const updateValue = (event: Event) => {
        const target = event.target as HTMLInputElement | HTMLTextAreaElement;
        emit('update:modelValue', target.value);
    };
</script>

<template>
    <label
        class="label"
        :for="id"
    >
        <CustomText
            v-if="label"
            class="text"
            :text="label"
            size="sm"
        />
        <textarea
            v-if="isTextarea"
            :id="id"
            class="input textarea"
            rows="7"
            :placeholder="placeholder"
            :value="modelValue"
            :required="required"
            :disabled="disabled"
            @input="updateValue"
        ></textarea>
        <input
            v-else
            :id="id"
            class="input"
            :type="type"
            :placeholder="placeholder"
            :required="required"
            :autocomplete="autocomplete"
            :minlength="minlength"
            :disabled="disabled"
            :value="modelValue"
            @input="updateValue"
        />
    </label>
</template>

<style scoped lang="scss">
    .label {
        display: flex;
        flex-direction: column;
        gap: var(--gap-2);

        width: 100%;

        color: var(--text-purple-700);
        font-size: var(--text-sm);

        .text {
            margin-left: 0.5rem;
            color: var(--text-purple-700);
        }
    }

    .textarea {
        resize: vertical;
        min-height: 7rem;
        line-height: var(--line-height-normal);

        scrollbar-width: thin;
        scrollbar-color: var(--bg-purple-200) transparent;
    }

    .input {
        width: 100%;
        color: var(--text-purple-700);
        font-size: var(--text-base, 1rem);

        background-color: var(--bg-white);
        border: 2px solid var(--border-purple-200);
        border-radius: var(--radius-2xl);

        padding: var(--padding-4);
        transition: border-color 0.2s;

        &::placeholder {
            color: var(--text-purple-200);
            opacity: 1;
        }

        &:focus {
            border-color: var(--border-purple-400);
            outline: none;
        }

        &:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }

        &:-webkit-autofill,
        &:-webkit-autofill:hover,
        &:-webkit-autofill:focus,
        &:-webkit-autofill:active {
            -webkit-text-fill-color: var(--text-purple-700) !important;
            caret-color: var(--text-purple-700) !important;
            -webkit-box-shadow: 0 0 0px 1000px var(--bg-white) inset !important;
        }
    }
</style>
