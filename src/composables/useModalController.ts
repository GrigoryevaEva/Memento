import { type Ref, ref } from 'vue';

import { onClickOutside, useEventListener } from '@vueuse/core';

export const useModalController = (modalRef?: Ref<HTMLElement | null>) => {
    const isOpen = ref(false);
    const triggerEl = ref<HTMLElement | null>(null);

    const open = (trigger?: HTMLElement | MouseEvent | null) => {
        if (trigger instanceof HTMLElement) {
            triggerEl.value = trigger;
        } else if (
            trigger &&
            'currentTarget' in trigger &&
            trigger.currentTarget instanceof HTMLElement
        ) {
            triggerEl.value = trigger.currentTarget;
        } else if (
            typeof document !== 'undefined' &&
            document.activeElement instanceof HTMLElement
        ) {
            triggerEl.value = document.activeElement;
        } else {
            triggerEl.value = null;
        }
        isOpen.value = true;
    };

    const close = () => {
        isOpen.value = false;
    };

    const toggle = (trigger?: HTMLElement | MouseEvent | null) => {
        if (isOpen.value) {
            close();
        } else {
            open(trigger);
        }
    };

    if (modalRef) {
        onClickOutside(modalRef, () => {
            if (isOpen.value) close();
        });
    }

    useEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen.value) close();
    });

    return {
        isOpen,
        triggerEl,
        open,
        close,
        toggle,
    };
};
