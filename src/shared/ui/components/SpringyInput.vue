<script setup lang="ts">
    import { computed, ref, watch } from 'vue';

    interface CharToken {
        key: number;
        char: string;
        isFresh: boolean;
    }

    interface Props {
        modelValue: string;
        id?: string;
        type?: 'text' | 'password' | 'search' | 'email';
        multiline?: boolean;
        placeholder?: string;
        autocomplete?: string;
        disabled?: boolean;
        variant?: 'default' | 'bare';
    }

    const props = withDefaults(defineProps<Props>(), {
        id: undefined,
        type: 'text',
        multiline: false,
        placeholder: '',
        autocomplete: undefined,
        disabled: false,
        variant: 'default',
    });

    const emit = defineEmits<{
        'update:modelValue': [value: string];
        input: [event: Event];
    }>();

    const fieldRef = ref<HTMLInputElement | HTMLTextAreaElement | null>(null);
    const mirrorRef = ref<HTMLElement | null>(null);
    const tokens = ref<CharToken[]>([]);
    const isAutofilled = ref(false);
    let nextKey = 1;

    const useNativeRendering = computed(
        () => props.multiline || props.type === 'password' || isAutofilled.value
    );

    const toDisplayChar = (ch: string) => ch;

    const syncTokens = (nextVal: string, animateDiff: boolean) => {
        const prev = tokens.value;
        const nextChars = Array.from(nextVal);

        if (!animateDiff) {
            tokens.value = nextChars.map((ch) => ({
                key: nextKey++,
                char: toDisplayChar(ch),
                isFresh: false,
            }));
            return;
        }

        // Preserve prefix and suffix keys so only newly inserted characters bounce
        let prefix = 0;
        while (
            prefix < prev.length &&
            prefix < nextChars.length &&
            prev[prefix]!.char === toDisplayChar(nextChars[prefix]!)
        ) {
            prefix += 1;
        }

        let prevTail = prev.length - 1;
        let nextTail = nextChars.length - 1;
        while (
            prevTail >= prefix &&
            nextTail >= prefix &&
            prev[prevTail]!.char === toDisplayChar(nextChars[nextTail]!)
        ) {
            prevTail -= 1;
            nextTail -= 1;
        }

        const result: CharToken[] = [];
        for (let i = 0; i < prefix; i++) {
            result.push({ ...prev[i]!, isFresh: false });
        }
        for (let i = prefix; i <= nextTail; i++) {
            result.push({
                key: nextKey++,
                char: toDisplayChar(nextChars[i]!),
                isFresh: true,
            });
        }
        for (let i = prevTail + 1; i < prev.length; i++) {
            result.push({ ...prev[i]!, isFresh: false });
        }

        tokens.value = result;
    };

    syncTokens(props.modelValue ?? '', false);

    watch(
        () => props.modelValue,
        (val) => {
            const str = val ?? '';
            const currentDisplay = tokens.value.map((t) => t.char).join('');
            const targetDisplay = Array.from(str).map(toDisplayChar).join('');
            if (currentDisplay !== targetDisplay) {
                syncTokens(str, false);
            }
        }
    );

    const hasValue = computed(() => (props.modelValue ?? '').length > 0);

    const syncScroll = () => {
        if (!fieldRef.value || !mirrorRef.value) return;
        mirrorRef.value.scrollTop = fieldRef.value.scrollTop;
        mirrorRef.value.scrollLeft = fieldRef.value.scrollLeft;
    };

    const handleInput = (e: Event) => {
        const target = e.target as HTMLInputElement | HTMLTextAreaElement;
        const val = target.value;
        if (!val) {
            isAutofilled.value = false;
        }
        if (!useNativeRendering.value) {
            syncTokens(val, true);
        }
        emit('update:modelValue', val);
        emit('input', e);
        requestAnimationFrame(syncScroll);
    };

    const handleAnimationStart = (e: AnimationEvent) => {
        if (e.animationName === 'springy-autofill-start') {
            isAutofilled.value = true;
        } else if (e.animationName === 'springy-autofill-cancel') {
            isAutofilled.value = false;
        }
    };

    const focus = () => {
        fieldRef.value?.focus();
    };

    defineExpose({ focus, el: fieldRef });
</script>

<template>
    <div
        class="springy-field"
        :class="[
            `variant-${variant}`,
            { 'is-multiline': multiline, 'has-value': hasValue, 'is-native': useNativeRendering },
        ]"
    >
        <div
            v-if="!useNativeRendering"
            ref="mirrorRef"
            class="springy-mirror"
            aria-hidden="true"
        >
            <template v-if="hasValue">
                <span
                    v-for="token in tokens"
                    :key="token.key"
                    class="springy-char"
                    :class="{ fresh: token.isFresh }"
                    v-text="token.char === ' ' ? '\u00A0' : token.char"
                />
            </template>
        </div>

        <textarea
            v-if="multiline"
            :id="id"
            ref="fieldRef"
            class="springy-native"
            :value="modelValue"
            :placeholder="placeholder"
            :disabled="disabled"
            @input="handleInput"
            @scroll="syncScroll"
        />

        <input
            v-else
            :id="id"
            ref="fieldRef"
            class="springy-native"
            :type="type"
            :value="modelValue"
            :placeholder="placeholder"
            :autocomplete="autocomplete"
            :disabled="disabled"
            @input="handleInput"
            @scroll="syncScroll"
            @animationstart="handleAnimationStart"
        />
    </div>
</template>

<style scoped lang="scss">
    .springy-field {
        position: relative;
        width: 100%;
    }

    .springy-mirror {
        position: absolute;
        inset: 0;
        z-index: 2;
        display: block;
        padding: 12px 14px;
        color: var(--ink);
        font-family: var(--sans);
        font-size: 0.96rem;
        font-weight: 400;
        line-height: 1.45;
        letter-spacing: normal;
        border: 2px solid transparent;
        border-radius: 10px;
        white-space: pre;
        overflow: hidden;
        pointer-events: none;
    }

    .springy-field.is-multiline .springy-mirror {
        white-space: pre-wrap;
        overflow-wrap: break-word;
    }

    .springy-field.variant-bare .springy-mirror {
        padding: 0;
        font-size: 1rem;
        font-weight: 500;
        border: none;
        border-radius: 0;
    }

    .springy-native {
        position: relative;
        z-index: 1;
        display: block;
        width: 100%;
        padding: 12px 14px;
        color: transparent;
        caret-color: var(--ink);
        font-family: var(--sans);
        font-size: 0.96rem;
        font-weight: 400;
        line-height: 1.45;
        letter-spacing: normal;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 10px;
        transition:
            border-color 0.16s ease,
            box-shadow 0.16s ease,
            background-color 0.16s ease;

        &::placeholder {
            color: var(--muted);
            opacity: 0.72;
        }

        &::selection {
            color: transparent;
            background: rgb(200 245 38 / 45%);
        }

        &:focus {
            box-shadow: 3px 3px 0 var(--accent-3);
            outline: none;
        }

        &:-webkit-autofill,
        &:-webkit-autofill:hover,
        &:-webkit-autofill:focus,
        &:-webkit-autofill:active {
            -webkit-text-fill-color: var(--ink);
            caret-color: var(--ink);
            box-shadow: 0 0 0 1000px var(--canvas) inset;
            animation: springy-autofill-start 0.01s both;
        }

        &:not(:-webkit-autofill) {
            animation: springy-autofill-cancel 0.01s both;
        }
    }

    .springy-field.is-native .springy-native {
        color: var(--ink);

        &::selection {
            color: inherit;
            background: rgb(200 245 38 / 45%);
        }
    }

    @keyframes springy-autofill-start {
        from {
            opacity: 0.999;
        }

        to {
            opacity: 1;
        }
    }

    @keyframes springy-autofill-cancel {
        from {
            opacity: 0.999;
        }

        to {
            opacity: 1;
        }
    }

    .springy-field.is-multiline .springy-native {
        min-height: 130px;
        resize: vertical;
        white-space: pre-wrap;
        overflow-wrap: break-word;
    }

    @media (max-width: 768px) {
        .springy-field.is-multiline .springy-native {
            min-height: 88px;
        }
    }

    .springy-field.variant-bare .springy-native {
        padding: 0;
        font-size: 1rem;
        font-weight: 500;
        background: transparent;
        border: none;
        border-radius: 0;

        &:focus {
            box-shadow: none;
        }
    }

    .springy-char {
        display: inline-block;
        white-space: pre;
        will-change: transform, opacity;

        &.fresh {
            animation: springy-pop 0.34s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }
    }

    @keyframes springy-pop {
        0% {
            opacity: 0;
            transform: translateY(-9px) scale(1.25) rotate(-4deg);
        }

        55% {
            opacity: 1;
            transform: translateY(2px) scale(0.95) rotate(1.5deg);
        }

        100% {
            opacity: 1;
            transform: translateY(0) scale(1) rotate(0deg);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .springy-mirror {
            display: none;
        }

        .springy-native {
            color: var(--ink);
        }
    }
</style>
