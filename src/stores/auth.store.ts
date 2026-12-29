import Logger from 'js-logger';

import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { ApiError, AuthApi, SectionApi, setUnauthorizedHandler } from '@/api';
import { useTheme } from '@/composables';
import type { AuthCredentials, ThemePreference, User } from '@/domain';

import { useCardStore } from './cards.store';
import { useNotificationStore } from './notifications.store';
import { useSectionStore } from './sections.store';

export const useAuthStore = defineStore('auth', () => {
    const user = ref<User | null>(null);
    const isInitialized = ref(false);
    const isLoadingData = ref(false);
    const hasLoadedData = ref(false);
    const dataError = ref<string | null>(null);
    const bootstrapError = ref<string | null>(null);
    const isSubmitting = ref(false);
    const authError = ref<string | null>(null);

    let bootstrapPromise: Promise<void> | null = null;

    const isAuthenticated = computed(() => user.value !== null);
    const email = computed(() => user.value?.email ?? null);

    const clearSessionData = () => {
        user.value = null;
        hasLoadedData.value = false;
        dataError.value = null;
        useSectionStore().reset();
        useCardStore().reset();
    };

    const loadUserData = async (): Promise<void> => {
        const notifications = useNotificationStore();
        isLoadingData.value = true;
        dataError.value = null;
        try {
            const { sections, cards } = await SectionApi.getSections();
            useSectionStore().setSections(sections);
            useCardStore().setCards(cards);
            hasLoadedData.value = true;
        } catch (error) {
            const message =
                error instanceof ApiError ? error.message : 'Не удалось загрузить данные';
            dataError.value = message;
            Logger.error('loadUserData failed:', message);
            notifications.notifyError(message, {
                actionLabel: 'Повторить',
                onAction: () => {
                    void loadUserData();
                },
            });
        } finally {
            isLoadingData.value = false;
        }
    };

    const syncUserTheme = (loadedUser: User) => {
        if (loadedUser.theme === 'dark' || loadedUser.theme === 'light') {
            useTheme().setTheme(loadedUser.theme);
        }
    };

    const isConnectivityError = (error: unknown): error is ApiError => {
        return (
            error instanceof ApiError &&
            (error.status === 0 || error.status === 408 || error.status >= 500)
        );
    };

    const bootstrap = async (): Promise<void> => {
        if (isInitialized.value) return;
        if (bootstrapPromise) return bootstrapPromise;

        bootstrapPromise = (async () => {
            bootstrapError.value = null;
            try {
                const currentUser = await AuthApi.me();
                user.value = currentUser;
                syncUserTheme(currentUser);
                await loadUserData();
            } catch (error) {
                clearSessionData();
                if (isConnectivityError(error)) {
                    bootstrapError.value = error.message;
                }
            } finally {
                isInitialized.value = true;
                bootstrapPromise = null;
            }
        })();

        return bootstrapPromise;
    };

    const retryBootstrap = async (): Promise<void> => {
        isInitialized.value = false;
        bootstrapError.value = null;
        await bootstrap();
    };

    const dismissBootstrapError = () => {
        bootstrapError.value = null;
    };

    const clearAuthError = () => {
        authError.value = null;
    };

    const login = async (credentials: AuthCredentials): Promise<boolean> => {
        isSubmitting.value = true;
        authError.value = null;
        try {
            const loggedInUser = await AuthApi.login(credentials);
            user.value = loggedInUser;
            syncUserTheme(loggedInUser);
            isInitialized.value = true;
            await loadUserData();
            return true;
        } catch (error) {
            const message = error instanceof ApiError ? error.message : 'Не удалось выполнить вход';
            authError.value = message;
            Logger.error('login failed:', message);
            return false;
        } finally {
            isSubmitting.value = false;
        }
    };

    const register = async (credentials: AuthCredentials): Promise<boolean> => {
        isSubmitting.value = true;
        authError.value = null;
        try {
            const registeredUser = await AuthApi.register(credentials);
            user.value = registeredUser;
            syncUserTheme(registeredUser);
            isInitialized.value = true;
            await loadUserData();
            return true;
        } catch (error) {
            const message =
                error instanceof ApiError ? error.message : 'Не удалось зарегистрироваться';
            authError.value = message;
            Logger.error('register failed:', message);
            return false;
        } finally {
            isSubmitting.value = false;
        }
    };

    const demoLogin = async (): Promise<boolean> => {
        isSubmitting.value = true;
        authError.value = null;
        try {
            const demo = await AuthApi.createDemoAccount();
            const loggedInUser = await AuthApi.login({
                email: demo.user.email,
                password: demo.password,
            });
            user.value = loggedInUser;
            syncUserTheme(loggedInUser);
            isInitialized.value = true;
            await loadUserData();
            return true;
        } catch (error) {
            const message =
                error instanceof ApiError ? error.message : 'Не удалось выполнить тестовый вход';
            authError.value = message;
            Logger.error('demoLogin failed:', message);
            return false;
        } finally {
            isSubmitting.value = false;
        }
    };

    const updateTheme = async (theme: ThemePreference): Promise<void> => {
        if (!user.value) return;
        user.value = { ...user.value, theme };
        try {
            const updated = await AuthApi.updateTheme(theme);
            if (user.value) {
                user.value = updated;
            }
        } catch (error) {
            Logger.error('updateTheme failed:', error);
        }
    };

    const logout = async (): Promise<void> => {
        try {
            await AuthApi.logout();
        } catch (error) {
            Logger.error('logout failed:', error);
        } finally {
            clearSessionData();
            authError.value = null;
        }
    };

    const bindUnauthorizedHandler = (onRedirectToLogin: () => void) => {
        setUnauthorizedHandler(() => {
            if (!user.value) return;
            clearSessionData();
            useNotificationStore().notifyError('Сессия истекла. Войдите снова');
            onRedirectToLogin();
        });
    };

    return {
        user,
        email,
        isAuthenticated,
        isInitialized,
        isLoadingData,
        hasLoadedData,
        dataError,
        bootstrapError,
        isSubmitting,
        authError,
        bootstrap,
        retryBootstrap,
        dismissBootstrapError,
        loadUserData,
        clearAuthError,
        login,
        register,
        demoLogin,
        logout,
        updateTheme,
        bindUnauthorizedHandler,
    };
});
