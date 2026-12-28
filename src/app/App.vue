<script setup lang="ts">
    import { onMounted } from 'vue';
    import { useRouter } from 'vue-router';

    import CustomButton from '@/shared/ui/components/CustomButton.vue';
    import CustomText from '@/shared/ui/components/CustomText.vue';
    import LogoContainer from '@/shared/ui/components/LogoContainer.vue';
    import ToastContainer from '@/shared/ui/components/ToastContainer.vue';

    import { useBreakpoints } from '@/composables';
    import { useAuthStore } from '@/stores';

    import { AUTH_PATH, HOME_PATH } from './routing/constants';
    import Navigation from './routing/Navigation.vue';

    const { isMobileAndTablet } = useBreakpoints();
    const router = useRouter();
    const authStore = useAuthStore();

    onMounted(() => {
        authStore.bindUnauthorizedHandler(() => {
            if (router.currentRoute.value.path !== AUTH_PATH) {
                router.push(AUTH_PATH);
            }
        });
    });

    const handleLogout = async () => {
        await authStore.logout();
        await router.push(AUTH_PATH);
    };
</script>

<template>
    <div class="appShell">
        <header
            v-if="authStore.isAuthenticated"
            class="appHeader"
            :class="{ headerMobile: isMobileAndTablet }"
        >
            <RouterLink
                :to="HOME_PATH"
                class="logoLink"
            >
                <LogoContainer />
            </RouterLink>

            <Navigation v-if="!isMobileAndTablet" />

            <div class="user">
                <CustomText
                    v-if="authStore.email"
                    class="userName"
                    :text="authStore.email"
                    size="sm"
                />
                <CustomButton
                    icon="logout"
                    theme="transparent"
                    aria-label="Выйти из аккаунта"
                    :shadow="false"
                    :when-click="handleLogout"
                />
            </div>
        </header>

        <main
            class="appMain"
            :class="{
                mainWithHeader: authStore.isAuthenticated,
                mainMobile: isMobileAndTablet,
                mainWithFooter: isMobileAndTablet && authStore.isAuthenticated,
            }"
        >
            <div
                v-if="!authStore.isInitialized"
                class="bootstrapLoader"
            >
                <LogoContainer size="200" />
                <CustomText
                    class="loaderText"
                    text="Загрузка..."
                    size="sm"
                />
            </div>
            <div
                v-else
                class="pageContainer"
            >
                <RouterView />
            </div>
        </main>

        <footer
            v-if="isMobileAndTablet && authStore.isAuthenticated"
            class="appFooter"
        >
            <Navigation />
        </footer>

        <ToastContainer />
    </div>
</template>

<style scoped lang="scss">
    .appShell {
        display: flex;
        flex-direction: column;
        min-height: 100dvh;
        width: 100%;
    }

    .appHeader {
        position: fixed;
        top: 0;
        right: 0;
        left: 0;
        z-index: 100;

        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--gap-4);

        height: 4rem;
        width: 100%;
        padding: 0 2rem;

        background-color: var(--bg-white);
        box-shadow: var(--shadow-sm);

        .logoLink {
            display: flex;
            align-items: center;
            flex-shrink: 0;
        }

        .user {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: var(--gap-2);

            min-width: 0;
            color: var(--text-purple-700);

            &Name {
                color: var(--text-purple-700);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                max-width: 16rem;
            }
        }
    }

    .headerMobile {
        padding: 0 1rem;

        .userName {
            max-width: 9rem;
        }
    }

    .appMain {
        display: flex;
        flex-direction: column;
        flex: 1;
        width: 100%;
        min-height: 100dvh;
        padding: 2rem 2.5rem;
    }

    .mainWithHeader {
        padding-top: 5.5rem;
    }

    .mainMobile {
        padding: 1.25rem 1rem;

        &.mainWithHeader {
            padding-top: 5rem;
        }
    }

    .mainWithFooter {
        padding-bottom: calc(5.25rem + env(safe-area-inset-bottom, 0px));
    }

    .pageContainer {
        display: flex;
        flex-direction: column;
        flex: 1;
        gap: var(--gap-6);

        width: 100%;
        max-width: 72rem;
        margin: 0 auto;
    }

    .bootstrapLoader {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--gap-4);
        flex: 1;

        :deep(.logoContainer) {
            flex: 0;
        }

        .loaderText {
            color: var(--text-purple-600);
        }
    }

    .appFooter {
        position: fixed;
        right: 0;
        left: 0;
        bottom: 0;
        z-index: 100;

        display: flex;
        align-items: center;

        min-height: 4rem;
        padding: 0.25rem var(--padding-2) calc(0.25rem + env(safe-area-inset-bottom, 0px));

        background-color: var(--bg-white);
        box-shadow: 0 -2px 8px rgb(0 0 0 / 6%);
    }
</style>
