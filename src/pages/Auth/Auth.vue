<script setup lang="ts">
    import { computed, ref } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomInput from '@/shared/ui/components/CustomInput.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';
    import LogoContainer from '@/shared/ui/components/LogoContainer.vue';

    import { useAuthStore } from '@/stores';

    const selectTab = ref<'login' | 'register'>('login');
    const formData = ref({
        email: '',
        password: '',
    });
    const localError = ref<string | null>(null);

    const route = useRoute();
    const router = useRouter();
    const authStore = useAuthStore();

    const errorMessage = computed(() => localError.value ?? authStore.authError);

    const redirectTarget = () => {
        const redirect = route.query.redirect;
        if (typeof redirect === 'string' && redirect.startsWith('/')) {
            return redirect;
        }
        return HOME_PATH;
    };

    const handleTabChange = (tab: 'login' | 'register') => {
        selectTab.value = tab;
        localError.value = null;
        authStore.clearAuthError();
    };

    const handleSubmit = async () => {
        localError.value = null;
        authStore.clearAuthError();

        const email = formData.value.email.trim();
        const password = formData.value.password;

        if (!email) {
            localError.value = 'Введите логин';
            return;
        }
        if (password.length < 5) {
            localError.value = 'Пароль должен содержать минимум 5 символов';
            return;
        }

        const ok =
            selectTab.value === 'login'
                ? await authStore.login({ email, password })
                : await authStore.register({ email, password });

        if (ok) {
            await router.push(redirectTarget());
        }
    };

    const handleTestLogin = async () => {
        localError.value = null;
        authStore.clearAuthError();

        const ok = await authStore.demoLogin();
        if (ok) {
            await router.push(redirectTarget());
        }
    };

    const buttonText = computed(() => {
        if (authStore.isSubmitting) {
            return selectTab.value === 'login' ? 'Вход...' : 'Регистрация...';
        }
        return selectTab.value === 'login' ? 'Войти' : 'Зарегистрироваться';
    });
</script>

<template>
    <div class="authWrapper">
        <div class="authModal">
            <LogoContainer
                size="200"
                class="authLogo"
            />

            <div
                class="tabsContainer"
                role="tablist"
            >
                <button
                    type="button"
                    role="tab"
                    :aria-selected="selectTab === 'login'"
                    class="tab"
                    :class="{ selectTab: selectTab === 'login' }"
                    @click="handleTabChange('login')"
                >
                    <CustomText
                        class="text"
                        text="Вход"
                    />
                </button>
                <button
                    type="button"
                    role="tab"
                    :aria-selected="selectTab === 'register'"
                    class="tab"
                    :class="{ selectTab: selectTab === 'register' }"
                    @click="handleTabChange('register')"
                >
                    <CustomText
                        class="text"
                        text="Регистрация"
                    />
                </button>
            </div>

            <div
                v-if="errorMessage"
                class="errorBanner"
                role="alert"
            >
                <CustomText
                    class="errorText"
                    :text="errorMessage"
                    size="sm"
                />
            </div>

            <form @submit.prevent="handleSubmit">
                <CustomInput
                    id="login"
                    v-model="formData.email"
                    label="Логин"
                    type="text"
                    autocomplete="username"
                    placeholder="Ваш логин"
                    :disabled="authStore.isSubmitting"
                    required
                />
                <CustomInput
                    id="password"
                    v-model="formData.password"
                    label="Пароль"
                    type="password"
                    :autocomplete="selectTab === 'login' ? 'current-password' : 'new-password'"
                    placeholder="Минимум 5 символов"
                    :minlength="5"
                    :disabled="authStore.isSubmitting"
                    required
                />
                <CustomButton
                    type="submit"
                    :text="buttonText"
                    :disabled="authStore.isSubmitting"
                    class="submitButton"
                    size="200"
                />
            </form>

            <CustomText
                class="textSeparator"
                text="или"
                size="xs"
            />

            <div class="testLoginContainer">
                <CustomButton
                    icon="briefcase"
                    class="testLoginButton"
                    theme="transparent"
                    :shadow="false"
                    :disabled="authStore.isSubmitting"
                    text="Тестовый вход"
                    size="200"
                    :when-click="handleTestLogin"
                />
                <CustomText
                    class="textHint"
                    text="Для работодателей: используйте тестовый вход для быстрого доступа к портфолио без регистрации"
                    size="xs"
                />
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .authWrapper {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 1;

        width: 100%;

        .authModal {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: var(--gap-6);

            width: 100%;
            max-width: 30rem;

            background-color: var(--bg-white);
            border-radius: var(--radius-3xl);

            padding: var(--padding-7) var(--padding-6);

            box-shadow: var(--shadow-lg);

            .authLogo {
                flex: 0;
            }

            .tabsContainer {
                display: flex;
                align-items: center;
                gap: var(--gap-2);

                height: 3.25rem;
                width: 100%;
                padding: 0.25rem;

                background-color: var(--bg-purple-50);
                border-radius: var(--radius-lg);

                .tab {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    height: 100%;

                    color: var(--text-purple-630);
                    border-radius: var(--radius-lg);
                    cursor: pointer;
                    transition: all 0.2s;

                    .text {
                        color: var(--text-purple-700);
                    }
                }

                .selectTab {
                    background-color: var(--bg-white);
                    box-shadow: var(--shadow-md);
                }
            }

            .errorBanner {
                width: 100%;
                padding: var(--padding-3) var(--padding-4);
                background-color: var(--bg-red-100);
                border: 1px solid var(--bg-red-200);
                border-radius: var(--radius-xl);

                .errorText {
                    color: var(--text-red-700);
                    text-align: center;
                }
            }

            .testLoginContainer {
                display: flex;
                flex-direction: column;
                gap: var(--gap-2);
                width: 100%;
            }

            .submitButton,
            .testLoginButton {
                border-radius: var(--radius-2xl);
                width: 100%;
            }

            .testLoginButton {
                border: 2px var(--border-purple-200) solid;
            }

            .submitButton {
                background-image: linear-gradient(
                    0.25turn,
                    var(--bg-purple-400),
                    var(--bg-pink-500),
                    var(--bg-purple-400)
                );

                background-size: 200% 100%;
                background-position: 0% 0%;
                transition: transform 0.2s ease;

                &:hover:not(:disabled) {
                    transform: translateY(-2px);
                    animation: spinGradient 2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
                }

                @keyframes spinGradient {
                    0% {
                        background-position: 0% 0%;
                    }
                    100% {
                        background-position: 200% 0%;
                    }
                }
            }

            .textSeparator,
            .textHint {
                text-align: center;
                color: var(--text-purple-500);
                font-size: var(--text-sm);
            }
        }

        form {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: var(--gap-5);

            width: 100%;
        }
    }
</style>
