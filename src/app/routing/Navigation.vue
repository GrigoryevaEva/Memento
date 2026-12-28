<script setup lang="ts">
    import IconSprite from '@shared/ui/assets/icons/IconSprite.vue';

    import { useRoute } from 'vue-router';

    import CustomText from '@/shared/ui/components/CustomText.vue';

    import { useBreakpoints } from '@/composables';

    import { HOME_PATH, navItems } from './constants';

    const { isMobileAndTablet } = useBreakpoints();
    const route = useRoute();

    const isActive = (path: string) => {
        if (path === HOME_PATH) {
            return route.path === HOME_PATH || route.path.startsWith('/sections/');
        }
        return route.path === path;
    };
</script>

<template>
    <nav
        class="nav"
        :class="{ navMobile: isMobileAndTablet }"
    >
        <RouterLink
            v-for="item in navItems"
            :key="item.path"
            :to="item.path"
            class="item"
            :class="{
                itemMobile: isMobileAndTablet,
                active: isActive(item.path),
            }"
        >
            <IconSprite
                :name="item.icon"
                class="icon"
            />
            <CustomText
                class="itemText"
                :text="item.name"
                :size="isMobileAndTablet ? 'xs' : 'base'"
            />
        </RouterLink>
    </nav>
</template>

<style scoped lang="scss">
    .nav {
        display: flex;
        gap: var(--gap-2);
        justify-content: flex-end;
    }

    .navMobile {
        width: 100%;
        justify-content: space-around;
    }

    .item {
        display: flex;
        gap: var(--gap-2);
        align-items: center;
        justify-content: center;

        border-radius: var(--radius-3xl);
        padding: 0.5rem 1rem;

        transition: background-color 0.2s;

        &:hover {
            background-color: var(--bg-purple-50);
        }

        &.active {
            background-color: var(--bg-purple-100);
        }
    }

    .itemMobile {
        flex-direction: column;
        flex: 1;
        gap: var(--gap-1);

        padding: 0.4rem 0.5rem;
        border-radius: var(--radius-xl);
    }

    .icon {
        height: 1.125rem;
        width: 1.125rem;
    }

    .icon,
    .itemText {
        color: var(--text-purple-700);
    }
</style>
