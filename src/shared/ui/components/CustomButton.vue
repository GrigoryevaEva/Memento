<script setup lang="ts">
    import IconSprite from '../assets/icons/IconSprite.vue';
    import type { TIconName } from '../assets/icons/types';
    import CustomText from './CustomText.vue';

    type Themes = 'main' | 'secondary' | 'transparent' | 'blue' | 'red' | 'green';

    interface Props {
        icon?: TIconName;
        text?: string;
        theme?: Themes;
        shadow?: boolean;
        size?: '100' | '200';
        type?: 'button' | 'submit' | 'reset';
        disabled?: boolean;
        ariaLabel?: string;
        whenClick?: () => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        icon: undefined,
        text: undefined,
        theme: 'main',
        shadow: true,
        size: '100',
        type: 'button',
        disabled: false,
        ariaLabel: undefined,
        whenClick: undefined,
    });

    const emit = defineEmits<{
        (e: 'click', event: MouseEvent): void;
    }>();

    const handleClick = (event: MouseEvent) => {
        if (props.disabled) return;
        if (props.type === 'button') {
            event.stopPropagation();
        }
        props.whenClick?.();
        emit('click', event);
    };
</script>

<template>
    <button
        :type="type"
        :disabled="disabled"
        :aria-label="ariaLabel || text"
        class="container"
        :class="{
            [theme]: true,
            shadow: shadow,
            [`container${size}`]: true,
            disabled: disabled,
        }"
        @click="handleClick"
    >
        <IconSprite
            v-if="icon"
            :name="icon"
            class="icon"
            width="16"
        />
        <CustomText
            v-if="text"
            :text="text"
            class="text"
        />
    </button>
</template>

<style scoped lang="scss">
    .container {
        display: flex;
        gap: var(--gap-2);
        align-items: center;
        justify-content: center;

        width: fit-content;

        border-radius: var(--radius-3xl);

        font-size: var(--text-base);

        cursor: pointer;

        transition: all 0.2s;

        &100 {
            padding: var(--padding-2) var(--padding-3);

            .icon {
                width: 1.2rem;
                height: 1.2rem;
            }
        }

        &200 {
            padding: var(--padding-4);

            .icon {
                height: 1.5rem;
                width: 1.5rem;
            }
        }

        .text {
            white-space: nowrap;
        }

        &.disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }
    }

    .shadow {
        box-shadow: var(--shadow-md);
    }

    .main {
        background-color: var(--bg-purple-400);

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background-color: var(--bg-purple-500);
            }
        }

        .icon,
        .text {
            color: var(--text-white);
        }
    }

    .blue {
        background-color: var(--bg-blue-100);
        border-radius: var(--radius-full);

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background-color: var(--bg-blue-200);
            }
        }

        .icon,
        .text {
            color: var(--text-blue-600);
        }
    }

    .red {
        background-color: var(--bg-red-100);
        border-radius: var(--radius-full);

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background-color: var(--bg-red-200);
            }
        }

        .icon,
        .text {
            color: var(--text-red-600);
        }
    }

    .green {
        background-color: var(--bg-green-100);
        border-radius: var(--radius-full);

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background-color: var(--bg-green-200);
            }
        }

        .icon,
        .text {
            color: var(--text-green-700);
        }
    }

    .transparent {
        border-radius: var(--radius-full);
        background-color: transparent;

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background-color: var(--bg-purple-50);
            }
        }

        .icon,
        .text {
            color: var(--text-purple-700);
        }
    }
</style>
