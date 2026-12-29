<script setup lang="ts">
    import { computed, inject, onMounted, type Ref, ref, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    import { HOME_PATH } from '@/app/routing/constants';

    import SpringyInput from '@/shared/ui/components/SpringyInput.vue';

    import { useFlipModal } from '@/composables';
    import { LAST_LEVEL } from '@/domain';
    import { useAuthStore } from '@/stores';

    const MOBILE_INTRO_KEY = 'memento-mobile-intro-seen';

    interface GuestInfoControl {
        triggerSeq: Ref<number>;
        triggerEl: Ref<HTMLElement | null>;
    }

    const selectTab = ref<'login' | 'register'>('login');
    const formData = ref({
        email: '',
        password: '',
    });
    const loginFieldError = ref<string | null>(null);
    const passFieldError = ref<string | null>(null);
    const isShaking = ref(false);
    const isInfoModalOpen = ref(false);
    const infoDialogRef = ref<HTMLElement | null>(null);

    const { isBackdropVisible, animateOpen, animateClose } = useFlipModal(infoDialogRef);

    const route = useRoute();
    const router = useRouter();
    const authStore = useAuthStore();

    const guestInfoControl = inject<GuestInfoControl | null>('guestInfoControl', null);

    const serverErrorMessage = computed(() => authStore.authError);

    const openInfoModal = (trigger?: HTMLElement | null) => {
        if (isInfoModalOpen.value) return;
        isInfoModalOpen.value = true;
        const resolvedTrigger =
            trigger ??
            (typeof document !== 'undefined' ? document.getElementById('mobileInfoTrigger') : null);
        void animateOpen(resolvedTrigger);
    };

    const closeInfoModal = () => {
        if (!isInfoModalOpen.value) return;
        animateClose(() => {
            isInfoModalOpen.value = false;
        });
    };

    if (guestInfoControl) {
        watch(guestInfoControl.triggerSeq, () => {
            if (isInfoModalOpen.value) {
                closeInfoModal();
            } else {
                openInfoModal(guestInfoControl.triggerEl.value);
            }
        });
    }

    onMounted(() => {
        if (typeof window === 'undefined') return;
        const isMobile = window.innerWidth > 0 && window.innerWidth <= 960;
        if (!isMobile) return;
        try {
            if (!window.localStorage.getItem(MOBILE_INTRO_KEY)) {
                window.localStorage.setItem(MOBILE_INTRO_KEY, '1');
                openInfoModal(null);
            }
        } catch {
            // ignore storage errors
        }
    });

    const triggerShake = () => {
        isShaking.value = false;
        requestAnimationFrame(() => {
            isShaking.value = true;
            setTimeout(() => {
                isShaking.value = false;
            }, 360);
        });
    };

    const redirectTarget = () => {
        const redirect = route.query.redirect;
        if (typeof redirect === 'string' && redirect.startsWith('/')) {
            return redirect;
        }
        return HOME_PATH;
    };

    const clearErrors = () => {
        loginFieldError.value = null;
        passFieldError.value = null;
        authStore.clearAuthError();
    };

    const handleTabChange = (tab: 'login' | 'register') => {
        selectTab.value = tab;
        clearErrors();
    };

    const handleSubmit = async () => {
        clearErrors();

        const email = formData.value.email.trim();
        const password = formData.value.password;

        if (!email) {
            loginFieldError.value = 'Введите логин';
        }
        if (password.length < 5) {
            passFieldError.value = 'Пароль должен содержать минимум 5 символов';
        }

        if (loginFieldError.value || passFieldError.value) {
            triggerShake();
            return;
        }

        const ok =
            selectTab.value === 'login'
                ? await authStore.login({ email, password })
                : await authStore.register({ email, password });

        if (ok) {
            await router.push(redirectTarget());
        } else {
            triggerShake();
        }
    };

    const handleTestLogin = async () => {
        clearErrors();
        isInfoModalOpen.value = false;
        const ok = await authStore.demoLogin();
        if (ok) {
            await router.push(redirectTarget());
        } else {
            triggerShake();
        }
    };

    const buttonText = computed(() => {
        if (authStore.isSubmitting) {
            return selectTab.value === 'login' ? 'Вход…' : 'Регистрация…';
        }
        return selectTab.value === 'login' ? 'Войти →' : 'Зарегистрироваться →';
    });
</script>

<template>
    <div class="auth-center-stage">
        <div class="guest-layout">
            <div class="guest-pitch-desktop">
                <div class="guest-pitch">
                    <div class="decay-stamp">Интервальное повторение</div>
                    <h1>Запоминай надолго по кривой Эббингауза</h1>
                    <p>
                        Создавай разделы и карточки с конспектами — Memento сам подскажет точный
                        момент, когда след памяти начинает угасать.
                    </p>
                    <div class="guest-curve-card">
                        <div class="chart-top">
                            <span>R(t) = e<sup>−t/S</sup></span>
                            <span class="stages-label"> {{ LAST_LEVEL }} этапов закрепления </span>
                        </div>
                        <svg
                            viewBox="0 0 360 90"
                            width="100%"
                            height="84"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path
                                d="M12 16 C 56 58, 118 76, 220 82 L 348 84"
                                stroke="var(--chart-fade)"
                                stroke-width="1.6"
                                stroke-dasharray="4 4"
                            />
                            <path
                                d="M12 16 C 44 42, 70 54, 96 58 L 96 18 C 136 34, 174 42, 214 46 L 214 16 C 266 24, 308 28, 348 30"
                                stroke="var(--chart-line)"
                                stroke-width="2.6"
                            />
                        </svg>
                    </div>
                </div>
            </div>

            <div
                class="auth-poster"
                :class="{ shake: isShaking }"
            >
                <div class="auth-wordmark">MEMENTO<span>.</span></div>

                <div
                    class="auth-tabs-wrap"
                    :class="{ 'is-register': selectTab === 'register' }"
                    role="tablist"
                >
                    <div class="auth-tab-slider" />
                    <button
                        type="button"
                        role="tab"
                        :aria-selected="selectTab === 'login'"
                        class="auth-tab-btn"
                        :class="{ active: selectTab === 'login' }"
                        @click="handleTabChange('login')"
                    >
                        Вход
                    </button>
                    <button
                        type="button"
                        role="tab"
                        :aria-selected="selectTab === 'register'"
                        class="auth-tab-btn"
                        :class="{ active: selectTab === 'register' }"
                        @click="handleTabChange('register')"
                    >
                        Регистрация
                    </button>
                </div>

                <div
                    v-if="serverErrorMessage"
                    class="form-err-banner"
                    role="alert"
                >
                    <span aria-hidden="true">⚠</span>
                    <span>{{ serverErrorMessage }}</span>
                </div>

                <form
                    novalidate
                    @submit.prevent="handleSubmit"
                >
                    <div
                        class="f-row"
                        :class="{ 'has-error': Boolean(loginFieldError) }"
                    >
                        <label for="login">ЛОГИН</label>
                        <SpringyInput
                            id="login"
                            v-model="formData.email"
                            type="text"
                            autocomplete="username"
                            placeholder="Ваш логин"
                            :disabled="authStore.isSubmitting"
                            @input="loginFieldError = null"
                        />
                        <div
                            v-if="loginFieldError"
                            class="field-err"
                            role="alert"
                        >
                            {{ loginFieldError }}
                        </div>
                    </div>

                    <div
                        class="f-row"
                        :class="{ 'has-error': Boolean(passFieldError) }"
                    >
                        <label for="password">ПАРОЛЬ</label>
                        <SpringyInput
                            id="password"
                            v-model="formData.password"
                            type="password"
                            :autocomplete="
                                selectTab === 'login' ? 'current-password' : 'new-password'
                            "
                            placeholder="Минимум 5 символов"
                            :disabled="authStore.isSubmitting"
                            @input="passFieldError = null"
                        />
                        <div
                            v-if="passFieldError"
                            class="field-err"
                            role="alert"
                        >
                            {{ passFieldError }}
                        </div>
                    </div>

                    <button
                        type="submit"
                        class="btn-block auth-submit"
                        :disabled="authStore.isSubmitting"
                    >
                        {{ buttonText }}
                    </button>
                </form>

                <div class="auth-sep">или</div>

                <button
                    type="button"
                    class="btn-outline test-login-btn"
                    :disabled="authStore.isSubmitting"
                    @click="handleTestLogin"
                >
                    <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.2"
                        aria-hidden="true"
                    >
                        <rect
                            x="2"
                            y="7"
                            width="20"
                            height="14"
                            rx="2"
                        />
                        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                    </svg>
                    <span>Тестовый вход</span>
                </button>

                <p class="test-login-hint">
                    Для работодателей: используйте тестовый вход для быстрого доступа к портфолио
                    без регистрации
                </p>
            </div>
        </div>

        <Teleport to="body">
            <div
                v-if="isInfoModalOpen"
                class="modal-backdrop info-modal-backdrop"
                :class="{ visible: isBackdropVisible }"
                role="dialog"
                aria-modal="true"
                aria-label="О сервисе Memento"
                @click.self="closeInfoModal"
            >
                <div
                    ref="infoDialogRef"
                    class="dialog-box info-modal-box"
                >
                    <div class="info-modal-top">
                        <div class="decay-stamp">Интервальное повторение</div>
                        <button
                            type="button"
                            class="btn-outline close-btn"
                            aria-label="Закрыть окно"
                            @click="closeInfoModal"
                        >
                            ✕
                        </button>
                    </div>

                    <h2 class="info-hero-title">Запоминай надолго по кривой Эббингауза</h2>
                    <p class="info-hero-desc">
                        Создавай папки и карточки с конспектами — Memento сам рассчитает точный
                        момент, когда знания пора освежить, чтобы они остались в долговременной
                        памяти.
                    </p>

                    <div class="guest-curve-card">
                        <div class="chart-top">
                            <span>R(t) = e<sup>−t/S</sup></span>
                            <span class="stages-label"> {{ LAST_LEVEL }} этапов закрепления </span>
                        </div>
                        <svg
                            viewBox="0 0 360 90"
                            width="100%"
                            height="84"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path
                                d="M12 16 C 56 58, 118 76, 220 82 L 348 84"
                                stroke="var(--chart-fade)"
                                stroke-width="1.6"
                                stroke-dasharray="4 4"
                            />
                            <path
                                d="M12 16 C 44 42, 70 54, 96 58 L 96 18 C 136 34, 174 42, 214 46 L 214 16 C 266 24, 308 28, 348 30"
                                stroke="var(--chart-line)"
                                stroke-width="2.6"
                            />
                        </svg>
                    </div>

                    <ul class="info-perks">
                        <li>
                            <span class="perk-num">01</span>
                            <span>Конспекты, формулы и термины — разложены по цветным разделам</span>
                        </li>
                        <li>
                            <span class="perk-num">02</span>
                            <span>Умный план и календарь показывают, что повторить именно
                                сегодня</span>
                        </li>
                        <li>
                            <span class="perk-num">03</span>
                            <span>Повторение свайпами без лишней зубрёжки</span>
                        </li>
                    </ul>

                    <div class="info-modal-actions">
                        <button
                            type="button"
                            class="btn-block info-cta"
                            @click="closeInfoModal"
                        >
                            Начать запоминать →
                        </button>
                        <button
                            type="button"
                            class="btn-outline info-cta"
                            :disabled="authStore.isSubmitting"
                            @click="handleTestLogin"
                        >
                            Попробовать демо
                        </button>
                    </div>
                </div>
            </div>
        </Teleport>
    </div>
</template>

<style scoped lang="scss">
    .auth-center-stage {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-height: calc(100dvh - 170px);
        padding: 16px 0;
    }

    .guest-layout {
        display: grid;
        grid-template-columns: 1fr 450px;
        align-items: center;
        gap: 34px;
        width: 100%;
        max-width: 980px;
        margin: 0 auto;
    }

    .guest-pitch {
        display: flex;
        flex-direction: column;
        gap: 18px;

        h1 {
            font-family: var(--display);
            font-size: clamp(1.9rem, 3.8vw, 3.1rem);
            font-weight: 900;
            line-height: 1.04;
            text-transform: uppercase;
        }

        p {
            max-width: 440px;
            color: var(--muted);
            font-size: 1rem;
            line-height: 1.6;
        }
    }

    .decay-stamp {
        display: inline-flex;
        align-items: center;
        align-self: flex-start;
        gap: 8px;
        padding: 4px 10px;
        color: var(--on-accent-2);
        font-family: var(--mono);
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        background: var(--accent-2);
        border: 1.5px solid var(--border);
        border-radius: 5px;
        transform: rotate(-1deg);
    }

    .guest-curve-card {
        padding: 16px 18px;
        color: var(--on-accent-1);
        background: var(--accent-1);
        border: 2.5px solid var(--border);
        border-radius: 16px;
        box-shadow: 6px 6px 0 var(--hero-shadow);
    }

    .chart-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
        color: rgb(247 244 236 / 65%);
        font-family: var(--mono);
        font-size: 0.68rem;
        text-transform: uppercase;
    }

    .stages-label {
        color: var(--accent-3);
        font-weight: 700;
    }

    .auth-poster {
        width: 100%;
        padding: 28px;
        background: var(--surface);
        border: 3px solid var(--border);
        border-radius: 18px;
        box-shadow: 10px 10px 0 var(--accent-2);
    }

    .auth-wordmark {
        font-family: var(--display);
        font-size: 1.75rem;
        font-weight: 900;
        text-align: center;

        span {
            color: var(--accent-2);
        }
    }

    .auth-tabs-wrap {
        position: relative;
        display: grid;
        grid-template-columns: 1fr 1fr;
        margin: 16px 0 20px;
        padding: 4px;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 12px;

        &.is-register .auth-tab-slider {
            transform: translateX(100%);
        }
    }

    .auth-tab-slider {
        position: absolute;
        top: 4px;
        left: 4px;
        z-index: 0;
        width: calc(50% - 4px);
        height: calc(100% - 8px);
        background: var(--ink);
        border-radius: 8px;
        transition: transform 0.36s cubic-bezier(0.34, 1.38, 0.64, 1);
    }

    .auth-tab-btn {
        position: relative;
        z-index: 1;
        padding: 10px;
        color: var(--ink);
        font-family: var(--mono);
        font-size: 0.76rem;
        font-weight: 700;
        text-transform: uppercase;
        background: transparent;
        border: none;
        transition: color 0.22s ease;
        cursor: pointer;

        &.active {
            color: var(--canvas);
        }
    }

    .auth-submit {
        width: 100%;
    }

    .auth-sep {
        margin: 16px 0;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.72rem;
        text-align: center;
    }

    .test-login-btn {
        width: 100%;
    }

    .test-login-hint {
        margin-top: 10px;
        color: var(--muted);
        font-size: 0.8rem;
        line-height: 1.45;
        text-align: center;
    }

    /* Full-overlay Mobile Info Modal */
    .info-modal-backdrop {
        padding: 16px;
    }

    .info-modal-box {
        display: flex;
        flex-direction: column;
        gap: 16px;
        width: min(520px, 100%);
        max-height: 90dvh;
        overflow-y: auto;
        box-shadow: 10px 10px 0 var(--accent-2);
    }

    .info-modal-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
    }

    .close-btn {
        padding: 6px 11px;
    }

    .info-hero-title {
        font-family: var(--display);
        font-size: clamp(1.32rem, 5.2vw, 1.85rem);
        font-weight: 900;
        line-height: 1.08;
        text-transform: uppercase;
    }

    .info-hero-desc {
        color: var(--muted);
        font-size: 0.94rem;
        line-height: 1.55;
    }

    .info-perks {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin: 2px 0;
        padding: 0;
        list-style: none;

        li {
            display: flex;
            align-items: flex-start;
            gap: 10px;
            font-size: 0.88rem;
            line-height: 1.45;
        }
    }

    .perk-num {
        flex-shrink: 0;
        padding: 2px 6px;
        color: var(--on-accent-3);
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 800;
        background: var(--accent-3);
        border: 1.5px solid var(--border);
        border-radius: 5px;
    }

    .info-modal-actions {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 4px;
    }

    .info-cta {
        width: 100%;
    }

    @media (max-width: 960px) {
        .auth-center-stage {
            min-height: calc(100dvh - 120px);
        }

        .guest-layout {
            grid-template-columns: 1fr;
            max-width: 440px;
            gap: 0;
        }

        .guest-pitch-desktop {
            display: none;
        }
    }
</style>
