<script setup lang="ts">
    import { ref, watch } from 'vue';

    import IconSprite from '@/shared/ui/assets/icons/IconSprite.vue';
    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';

    import { useBreakpoints } from '@/composables';
    import type { Card } from '@/domain';

    interface Props {
        card: Card;
        disabled?: boolean;
        whenRemember: (card: Card) => void;
        whenForget: (card: Card) => void;
    }

    const props = withDefaults(defineProps<Props>(), {
        disabled: false,
    });

    const { isMobileAndTablet } = useBreakpoints();
    const isTextVisible = ref(false);

    watch(
        () => props.card.id,
        () => {
            isTextVisible.value = false;
        }
    );

    const handleCheckText = () => {
        isTextVisible.value = true;
    };

    const handleRemember = () => {
        props.whenRemember(props.card);
    };

    const handleForget = () => {
        props.whenForget(props.card);
    };
</script>

<template>
    <div
        v-if="!isTextVisible"
        class="reviewCard"
        :class="{ reviewCardMobile: isMobileAndTablet }"
    >
        <div class="nameContainer">
            <CustomText
                class="name"
                :text="card.name"
                type="header"
            />
        </div>
        <IconSprite
            class="icon"
            name="brain"
        />
        <CustomText
            class="hint"
            text="Постарайтесь вспомнить содержимое..."
            size="lg"
        />
        <div class="buttonContainer">
            <CustomButton
                class="button completeButton"
                icon="checkCircle"
                text="Я отлично помню текст"
                size="200"
                :disabled="disabled"
                :when-click="handleRemember"
            />
            <CustomButton
                class="button checkTextButton"
                theme="transparent"
                :shadow="false"
                icon="eye"
                text="Проверить себя (показать текст)"
                size="200"
                :disabled="disabled"
                :when-click="handleCheckText"
            />
        </div>
    </div>

    <div
        v-else
        class="reviewCardTextVisible"
        :class="{ reviewCardTextVisibleMobile: isMobileAndTablet }"
    >
        <div class="nameContainer">
            <CustomText
                class="name"
                :text="card.name"
                type="header"
            />
        </div>
        <div class="contentContainer">
            <div class="textContainer">
                <CustomText
                    class="text"
                    :text="card.text"
                    size="lg"
                />
            </div>
            <CustomText
                class="hint"
                text="Как хорошо вы вспомнили?"
            />
            <div class="buttonContainer">
                <CustomButton
                    class="button returnCardButton"
                    theme="red"
                    :shadow="false"
                    icon="xCircle"
                    :text="isMobileAndTablet ? '' : 'Нужно повторить'"
                    aria-label="Нужно повторить"
                    size="200"
                    :disabled="disabled"
                    :when-click="handleForget"
                />
                <CustomButton
                    class="button completeButton"
                    icon="checkCircle"
                    :text="isMobileAndTablet ? '' : 'Помню отлично'"
                    aria-label="Помню отлично"
                    size="200"
                    :disabled="disabled"
                    :when-click="handleRemember"
                />
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .reviewCard,
    .reviewCardTextVisible {
        display: flex;
        flex-direction: column;
        align-items: center;

        width: 100%;
        background-color: var(--bg-white);
        border-radius: var(--radius-3xl);
        padding: var(--padding-7) var(--padding-5);
        box-shadow: var(--shadow-lg);

        .nameContainer {
            max-height: 6rem;
            overflow-y: auto;
            line-height: var(--line-height-normal);
            width: 100%;

            &::-webkit-scrollbar {
                width: 6px;
            }

            &::-webkit-scrollbar-track {
                background: transparent;
                border-radius: 10px;
            }

            &::-webkit-scrollbar-thumb {
                background: linear-gradient(-30deg, var(--bg-purple-400), var(--bg-pink-500));
                border-radius: 10px;
            }

            .name {
                font-size: var(--text-2xl);
                text-align: center;
                overflow-wrap: break-word;
            }
        }

        .completeButton {
            background-image: linear-gradient(
                0.25turn,
                var(--bg-lazure-100),
                var(--bg-lazure-200),
                var(--bg-lazure-100)
            );
            background-size: 200% 100%;
            background-position: 0% 0%;
            transition: transform 0.2s ease;

            &:hover:not(:disabled) {
                transform: translateY(-2px);
                animation: spinGradient 2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
            }
        }

        @keyframes spinGradient {
            0% {
                background-position: 0% 0%;
            }
            100% {
                background-position: 200% 0%;
            }
        }

        .icon,
        .hint {
            color: var(--text-purple-630);
        }

        .hint {
            text-align: center;
        }

        &Mobile {
            padding: var(--padding-5) var(--padding-4);
        }
    }

    .reviewCard {
        gap: var(--gap-7);

        &Mobile {
            gap: var(--gap-5);
        }

        .icon {
            width: 2.5rem;
            height: 2.5rem;
        }

        .buttonContainer {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: var(--gap-4);
            width: 100%;

            .button {
                width: 100%;
                border-radius: var(--radius-3xl);
            }

            .checkTextButton {
                border: 2px var(--border-purple-200) solid;
            }
        }
    }

    .reviewCardTextVisible {
        gap: var(--gap-6);

        &Mobile {
            gap: var(--gap-4);
        }

        .contentContainer {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: var(--gap-5);
            width: 100%;

            .textContainer {
                max-height: 17rem;
                width: 100%;
                overflow-y: auto;
                line-height: var(--line-height-normal);
                padding: var(--padding-3) var(--padding-4);
                background-color: var(--bg-purple-50);
                border-radius: var(--radius-2xl);

                &::-webkit-scrollbar {
                    width: 6px;
                }

                &::-webkit-scrollbar-track {
                    background: transparent;
                    border-radius: 10px;
                }

                &::-webkit-scrollbar-thumb {
                    background: linear-gradient(-30deg, var(--bg-purple-400), var(--bg-pink-500));
                    border-radius: 10px;
                }

                .text {
                    white-space: pre-wrap;
                    overflow-wrap: break-word;
                }
            }

            .buttonContainer {
                display: flex;
                gap: var(--gap-4);
                width: 100%;

                .button {
                    flex: 1;
                    flex-direction: column;
                    border-radius: var(--radius-3xl);
                }
            }
        }

        &Mobile {
            .contentContainer {
                .textContainer {
                    max-height: 12rem;
                }
            }
        }
    }
</style>
