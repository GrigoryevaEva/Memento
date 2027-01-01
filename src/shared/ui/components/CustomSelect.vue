<script setup lang="ts">
    import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';

    export interface SelectOption {
        value: string | number;
        label: string;
        meta?: string;
    }

    interface Props {
        id?: string;
        modelValue: string | number;
        options: SelectOption[];
        disabled?: boolean;
        ariaLabel?: string;
    }

    const props = withDefaults(defineProps<Props>(), {
        id: undefined,
        disabled: false,
        ariaLabel: undefined,
    });

    const emit = defineEmits<{
        'update:modelValue': [value: string | number];
    }>();

    const triggerRef = ref<HTMLButtonElement | null>(null);
    const menuRef = ref<HTMLElement | null>(null);
    const isOpen = ref(false);
    const activeIndex = ref(0);
    const openUpward = ref(false);
    const menuStyle = ref<Record<string, string>>({});

    const selectedOption = computed(
        () => props.options.find((opt) => opt.value === props.modelValue) ?? props.options[0]
    );

    const selectedIndex = computed(() => {
        const idx = props.options.findIndex((opt) => opt.value === props.modelValue);
        return idx >= 0 ? idx : 0;
    });

    const updatePosition = () => {
        const trigger = triggerRef.value;
        if (!trigger || typeof window === 'undefined') return;

        const rect = trigger.getBoundingClientRect();
        const viewportH = window.innerHeight || 667;
        const viewportW = window.innerWidth || 375;
        const desiredMaxH = Math.min(268, Math.floor(viewportH * 0.44));
        const spaceBelow = viewportH - rect.bottom - 14;
        const spaceAbove = rect.top - 14;

        const shouldOpenUp = spaceBelow < Math.min(200, desiredMaxH) && spaceAbove > spaceBelow;
        openUpward.value = shouldOpenUp;

        const availableH = Math.max(
            120,
            Math.min(desiredMaxH, shouldOpenUp ? spaceAbove : spaceBelow)
        );
        const width = Math.min(rect.width, viewportW - 24);
        const left = Math.max(12, Math.min(rect.left, viewportW - width - 12));

        const style: Record<string, string> = {
            left: `${left}px`,
            width: `${width}px`,
            maxHeight: `${availableH}px`,
        };

        if (shouldOpenUp) {
            style.bottom = `${viewportH - rect.top + 8}px`;
            style.top = 'auto';
        } else {
            style.top = `${rect.bottom + 8}px`;
            style.bottom = 'auto';
        }

        menuStyle.value = style;
    };

    const scrollActiveIntoView = () => {
        void nextTick(() => {
            const el = menuRef.value?.querySelector<HTMLElement>('.ios-option.is-active');
            if (el && typeof el.scrollIntoView === 'function') {
                el.scrollIntoView({ block: 'nearest' });
            }
        });
    };

    const close = () => {
        if (!isOpen.value) return;
        isOpen.value = false;
        removeGlobalListeners();
    };

    const handleOutsidePointer = (e: Event) => {
        const target = e.target as Node | null;
        if (!target) return;
        if (triggerRef.value?.contains(target) || menuRef.value?.contains(target)) {
            return;
        }
        close();
    };

    const handleGlobalKeydown = (e: KeyboardEvent) => {
        if (!isOpen.value) return;

        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close();
            triggerRef.value?.focus();
            return;
        }

        const total = props.options.length;
        if (total === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            activeIndex.value = (activeIndex.value + 1) % total;
            scrollActiveIntoView();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            activeIndex.value = (activeIndex.value - 1 + total) % total;
            scrollActiveIntoView();
        } else if (e.key === 'Home') {
            e.preventDefault();
            activeIndex.value = 0;
            scrollActiveIntoView();
        } else if (e.key === 'End') {
            e.preventDefault();
            activeIndex.value = total - 1;
            scrollActiveIntoView();
        } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const picked = props.options[activeIndex.value];
            if (picked) {
                selectOption(picked);
            }
        }
    };

    const handleViewportChange = () => {
        if (isOpen.value) {
            updatePosition();
        }
    };

    const addGlobalListeners = () => {
        window.addEventListener('pointerdown', handleOutsidePointer, true);
        window.addEventListener('keydown', handleGlobalKeydown, true);
        window.addEventListener('resize', handleViewportChange);
    };

    const removeGlobalListeners = () => {
        window.removeEventListener('pointerdown', handleOutsidePointer, true);
        window.removeEventListener('keydown', handleGlobalKeydown, true);
        window.removeEventListener('resize', handleViewportChange);
    };

    const open = async () => {
        if (props.disabled || isOpen.value) return;
        activeIndex.value = selectedIndex.value;
        updatePosition();
        isOpen.value = true;
        addGlobalListeners();
        await nextTick();
        scrollActiveIntoView();
    };

    const toggle = () => {
        if (isOpen.value) {
            close();
        } else {
            void open();
        }
    };

    const selectOption = (option: SelectOption) => {
        emit('update:modelValue', option.value);
        close();
        triggerRef.value?.focus();
    };

    const handleTriggerKeydown = (e: KeyboardEvent) => {
        if (props.disabled) return;
        if (
            !isOpen.value &&
            (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')
        ) {
            e.preventDefault();
            void open();
        }
    };

    watch(
        () => props.disabled,
        (disabled) => {
            if (disabled) close();
        }
    );

    onBeforeUnmount(() => {
        removeGlobalListeners();
    });
</script>

<template>
    <div
        class="ios-select"
        :class="{ 'is-open': isOpen, 'is-disabled': disabled }"
    >
        <button
            :id="id"
            ref="triggerRef"
            type="button"
            class="ios-select-trigger"
            role="combobox"
            :aria-expanded="isOpen"
            aria-haspopup="listbox"
            :aria-label="ariaLabel"
            :disabled="disabled"
            @click="toggle"
            @keydown="handleTriggerKeydown"
        >
            <span class="ios-trigger-label">{{ selectedOption?.label }}</span>
            <span class="ios-trigger-right">
                <span
                    v-if="selectedOption?.meta"
                    class="ios-trigger-meta"
                >
                    {{ selectedOption.meta }}
                </span>
                <svg
                    class="ios-chevron"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <polyline points="6 9 12 15 18 9" />
                </svg>
            </span>
        </button>

        <Teleport to="body">
            <Transition :name="openUpward ? 'ios-pop-up' : 'ios-pop-down'">
                <div
                    v-if="isOpen"
                    ref="menuRef"
                    class="ios-select-menu"
                    :class="{ 'is-upward': openUpward }"
                    :style="menuStyle"
                    role="listbox"
                >
                    <button
                        v-for="(option, index) in options"
                        :key="String(option.value)"
                        type="button"
                        role="option"
                        class="ios-option"
                        :class="{
                            'is-selected': option.value === modelValue,
                            'is-active': index === activeIndex,
                        }"
                        :data-value="String(option.value)"
                        :aria-selected="option.value === modelValue"
                        @mouseenter="activeIndex = index"
                        @click="selectOption(option)"
                    >
                        <span
                            class="ios-check"
                            aria-hidden="true"
                        >
                            <svg
                                v-if="option.value === modelValue"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="3"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </span>
                        <span class="ios-option-label">{{ option.label }}</span>
                        <span
                            v-if="option.meta"
                            class="ios-option-meta"
                        >
                            {{ option.meta }}
                        </span>
                    </button>
                </div>
            </Transition>
        </Teleport>
    </div>
</template>

<style scoped lang="scss">
    .ios-select {
        position: relative;
        width: 100%;
    }

    .ios-select-trigger {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 11px 14px;
        color: var(--ink);
        font-family: var(--sans);
        font-size: 0.94rem;
        font-weight: 500;
        text-align: left;
        background: var(--canvas);
        border: 2px solid var(--border);
        border-radius: 10px;
        transition:
            border-color 0.16s ease,
            box-shadow 0.18s ease,
            transform 0.14s cubic-bezier(0.22, 1, 0.36, 1),
            background-color 0.16s ease;
        cursor: pointer;

        @media (hover: hover) and (pointer: fine) {
            &:hover:not(:disabled) {
                background: var(--surface-soft);
            }
        }

        &:active:not(:disabled) {
            transform: scale(0.99);
        }

        &:focus-visible,
        .ios-select.is-open & {
            box-shadow: 3px 3px 0 var(--accent-3);
            outline: none;
        }

        &:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }
    }

    .ios-trigger-label {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .ios-trigger-right {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
        gap: 8px;
    }

    .ios-trigger-meta {
        padding: 2px 7px;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.72rem;
        font-weight: 600;
        background: var(--surface);
        border: 1.5px solid var(--border);
        border-radius: 6px;
    }

    .ios-chevron {
        flex-shrink: 0;
        color: var(--ink);
        transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);

        .ios-select.is-open & {
            transform: rotate(180deg);
        }
    }

    .ios-select-menu {
        position: fixed;
        z-index: 900;
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 6px;
        color: var(--ink);
        background: var(--surface-glass);
        border: 2.5px solid var(--border);
        border-radius: 14px;
        box-shadow: 6px 6px 0 var(--shadow);
        overflow-y: auto;
        transform-origin: top center;
        backdrop-filter: blur(18px);
        -webkit-overflow-scrolling: touch;

        &.is-upward {
            transform-origin: bottom center;
        }
    }

    .ios-option {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        padding: 9px 10px;
        color: var(--ink);
        font-family: var(--sans);
        font-size: 0.9rem;
        font-weight: 500;
        text-align: left;
        background: transparent;
        border: 1.5px solid transparent;
        border-radius: 9px;
        transition:
            background-color 0.14s ease,
            border-color 0.14s ease,
            transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
        cursor: pointer;

        &.is-active {
            background: var(--canvas);
        }

        &.is-selected {
            color: var(--on-accent-3);
            font-weight: 700;
            background: var(--accent-3);
            border-color: var(--border);
        }

        &:active {
            transform: scale(0.985);
        }
    }

    .ios-check {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 18px;
        height: 18px;

        svg {
            animation: ios-check-pop 0.24s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }
    }

    .ios-option-label {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .ios-option-meta {
        flex-shrink: 0;
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.72rem;
        font-weight: 600;

        .ios-option.is-selected & {
            color: var(--on-accent-3);
        }
    }

    @keyframes ios-check-pop {
        from {
            opacity: 0;
            transform: scale(0.5);
        }

        to {
            opacity: 1;
            transform: scale(1);
        }
    }

    .ios-pop-down-enter-active,
    .ios-pop-up-enter-active {
        transition:
            opacity 0.2s ease,
            transform 0.26s cubic-bezier(0.22, 1.18, 0.36, 1);
    }

    .ios-pop-down-leave-active,
    .ios-pop-up-leave-active {
        transition:
            opacity 0.14s ease-in,
            transform 0.14s ease-in;
    }

    .ios-pop-down-enter-from,
    .ios-pop-down-leave-to {
        opacity: 0;
        transform: translateY(-6px) scale(0.94);
    }

    .ios-pop-up-enter-from,
    .ios-pop-up-leave-to {
        opacity: 0;
        transform: translateY(6px) scale(0.94);
    }

    @media (prefers-reduced-motion: reduce) {
        .ios-chevron,
        .ios-pop-down-enter-active,
        .ios-pop-down-leave-active,
        .ios-pop-up-enter-active,
        .ios-pop-up-leave-active {
            transition: none;
        }
    }
</style>
