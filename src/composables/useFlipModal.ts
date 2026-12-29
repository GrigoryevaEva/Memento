import { nextTick, type Ref, ref } from 'vue';

function prefersReducedMotion(): boolean {
    return (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}

/**
 * FLIP morph animation for modals (identical feel to CommandPalette search button morph).
 */
export function useFlipModal(dialogRef: Ref<HTMLElement | null>) {
    const isBackdropVisible = ref(false);
    let triggerEl: HTMLElement | null = null;
    let isClosing = false;

    const animateOpen = async (trigger?: HTMLElement | null) => {
        isClosing = false;
        triggerEl = trigger ?? null;
        const fromRect = triggerEl?.getBoundingClientRect() ?? null;

        await nextTick();
        const modal = dialogRef.value;

        if (triggerEl) {
            triggerEl.classList.add('morphed-out');
        }

        requestAnimationFrame(() => {
            isBackdropVisible.value = true;
        });

        if (!prefersReducedMotion() && modal && fromRect && typeof modal.animate === 'function') {
            const toRect = modal.getBoundingClientRect();
            const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
            const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
            const sx = Math.max(0.22, Math.min(1, fromRect.width / Math.max(1, toRect.width)));
            const sy = Math.max(0.18, Math.min(1, fromRect.height / Math.max(1, toRect.height)));

            modal.animate(
                [
                    {
                        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
                        borderRadius: '18px',
                        opacity: 0.65,
                    },
                    {
                        transform: 'translate3d(0, 0, 0) scale(1, 1)',
                        borderRadius: '18px',
                        opacity: 1,
                    },
                ],
                {
                    duration: 280,
                    easing: 'cubic-bezier(0.22, 1.15, 0.36, 1)',
                    fill: 'forwards',
                }
            );
        }
    };

    const animateClose = (onFinish: () => void) => {
        if (isClosing) return;
        isClosing = true;
        isBackdropVisible.value = false;

        const modal = dialogRef.value;
        const trigger = triggerEl;

        const done = () => {
            trigger?.classList.remove('morphed-out');
            triggerEl = null;
            isClosing = false;
            if (modal && typeof modal.getAnimations === 'function') {
                modal.getAnimations().forEach((a) => a.cancel());
            }
            onFinish();
        };

        if (!prefersReducedMotion() && modal && trigger && typeof modal.animate === 'function') {
            const fromRect = trigger.getBoundingClientRect();
            const toRect = modal.getBoundingClientRect();
            const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
            const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
            const sx = Math.max(0.22, Math.min(1, fromRect.width / Math.max(1, toRect.width)));
            const sy = Math.max(0.18, Math.min(1, fromRect.height / Math.max(1, toRect.height)));

            const anim = modal.animate(
                [
                    {
                        transform: 'translate3d(0, 0, 0) scale(1, 1)',
                        borderRadius: '18px',
                        opacity: 1,
                    },
                    {
                        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
                        borderRadius: '18px',
                        opacity: 0.25,
                    },
                ],
                {
                    duration: 200,
                    easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
                    fill: 'forwards',
                }
            );
            anim.onfinish = done;
        } else {
            done();
        }
    };

    return {
        isBackdropVisible,
        animateOpen,
        animateClose,
    };
}
