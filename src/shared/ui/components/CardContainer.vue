<script setup lang="ts">
    import { useBreakpoints } from '@/composables';

    import CustomButton from './CustomButton.vue';

    type Theme = 'main' | 'ready' | 'overdue';

    interface Props {
        hover?: boolean;
        clickable?: boolean;
        theme?: Theme;
        whenEdit?: () => void;
        whenDelete?: () => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        hover: true,
        clickable: false,
        theme: 'main',
        whenEdit: undefined,
        whenDelete: undefined,
    });

    const { isMobileAndTablet } = useBreakpoints();
</script>

<template>
    <div
        class="cardContainer"
        :class="{
            rootHover: hover,
            clickable: clickable,
            [theme]: theme !== 'main',
        }"
    >
        <div class="content">
            <slot></slot>
        </div>
        <div
            v-if="hover && (whenEdit || whenDelete)"
            class="buttonsContainer"
            :class="{
                buttonsContainerMobile: isMobileAndTablet,
            }"
        >
            <CustomButton
                v-if="whenEdit"
                theme="blue"
                icon="edit"
                aria-label="Редактировать"
                :shadow="false"
                :when-click="whenEdit"
            />
            <CustomButton
                v-if="whenDelete"
                theme="red"
                icon="trash"
                aria-label="Удалить"
                :shadow="false"
                :when-click="whenDelete"
            />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .cardContainer {
        min-width: 0;
        width: 100%;
        background-color: var(--bg-white);
        padding: var(--padding-6);

        border: 1px solid transparent;
        border-radius: var(--radius-3xl);

        box-shadow: var(--shadow-md);
        transition:
            box-shadow 0.2s,
            transform 0.2s;

        .buttonsContainer {
            display: flex;
            gap: var(--gap-2);
            align-self: flex-start;

            width: fit-content;
            height: fit-content;

            opacity: 0;
            transition: opacity 0.2s;

            &Mobile {
                opacity: 1;
                flex-direction: column;
            }
        }
    }

    .clickable {
        cursor: pointer;
    }

    .ready {
        border-color: var(--bg-yellow-300);
    }

    .overdue {
        border-color: var(--bg-pink-300);
    }

    .rootHover {
        display: flex;
        gap: var(--gap-3);
        align-items: stretch;

        .content {
            flex: 1;
            min-width: 0;
            display: flex;
            align-items: center;
        }

        &:focus-within .buttonsContainer {
            opacity: 1;
        }

        @media (hover: hover) and (pointer: fine) {
            &:hover {
                box-shadow: var(--shadow-lg);
            }

            &:hover .buttonsContainer {
                opacity: 1;
            }
        }
    }
</style>
