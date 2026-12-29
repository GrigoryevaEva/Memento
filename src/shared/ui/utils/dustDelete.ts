interface DustParticle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    alpha: number;
    decay: number;
    rotation: number;
    vr: number;
    color: string;
    isCircle: boolean;
}

/**
 * Plays a "Dust Delete" particle disintegration animation over an element
 * before invoking `onDisintegrated`. Falls back immediately in reduced-motion
 * or non-canvas test environments.
 */
export function playDustDelete(
    element: HTMLElement | null,
    accentColor: string,
    onDisintegrated: () => void
): void {
    const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!element || prefersReducedMotion || typeof document === 'undefined') {
        onDisintegrated();
        return;
    }

    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
        onDisintegrated();
        return;
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext?.('2d');
    if (!ctx) {
        onDisintegrated();
        return;
    }

    const padX = 70;
    const padTop = 70;
    const padBottom = 30;
    const width = Math.ceil(rect.width + padX * 2);
    const height = Math.ceil(rect.height + padTop + padBottom);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.position = 'fixed';
    canvas.style.left = `${rect.left - padX}px`;
    canvas.style.top = `${rect.top - padTop}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '9998';
    ctx.scale(dpr, dpr);

    const computed = getComputedStyle(document.documentElement);
    const inkColor = computed.getPropertyValue('--ink').trim() || '#111214';
    const surfaceColor = computed.getPropertyValue('--surface').trim() || '#fffdf9';
    const mutedColor = computed.getPropertyValue('--muted').trim() || '#52555c';
    const spineColor = accentColor || '#e83828';

    const palette = [spineColor, spineColor, inkColor, mutedColor, surfaceColor];
    const particleCount = Math.min(160, Math.max(90, Math.floor((rect.width * rect.height) / 280)));
    const particles: DustParticle[] = [];

    for (let i = 0; i < particleCount; i++) {
        const localX = Math.random() * rect.width;
        const localY = Math.random() * rect.height;
        const fromSpine = localX < 64;
        const color = fromSpine ? spineColor : palette[Math.floor(Math.random() * palette.length)]!;

        // Bias particles to drift upward and slightly right like dust blown away
        const speed = 0.8 + Math.random() * 2.8;
        const angle = -Math.PI / 2 + (Math.random() - 0.32) * 1.4;

        particles.push({
            x: padX + localX,
            y: padTop + localY,
            vx: Math.cos(angle) * speed + (localX / Math.max(1, rect.width)) * 1.4,
            vy: Math.sin(angle) * speed - Math.random() * 0.8,
            size: 2 + Math.random() * 3.8,
            alpha: 0.78 + Math.random() * 0.22,
            decay: 0.018 + Math.random() * 0.022,
            rotation: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 0.16,
            color,
            isCircle: Math.random() > 0.55,
        });
    }

    document.body.appendChild(canvas);

    // Dissolve the element itself quickly while particles scatter
    element.style.transition = 'opacity 0.2s ease, transform 0.24s ease, filter 0.22s ease';
    element.style.opacity = '0';
    element.style.transform = 'scale(0.94) translateY(-4px)';
    element.style.filter = 'blur(4px)';
    element.style.pointerEvents = 'none';

    let removedFromStore = false;
    const triggerStoreRemoval = () => {
        if (!removedFromStore) {
            removedFromStore = true;
            onDisintegrated();
        }
    };

    const storeTimer = window.setTimeout(triggerStoreRemoval, 210);
    const startTime = performance.now();

    const step = (now: number) => {
        ctx.clearRect(0, 0, width, height);
        let alive = 0;

        for (const p of particles) {
            if (p.alpha <= 0.01) continue;
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.985;
            p.vy -= 0.025; // gentle upward float
            p.rotation += p.vr;
            p.alpha = Math.max(0, p.alpha - p.decay);

            if (p.alpha > 0.01) {
                alive += 1;
                ctx.save();
                ctx.globalAlpha = p.alpha;
                ctx.fillStyle = p.color;
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotation);
                if (p.isCircle) {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
                }
                ctx.restore();
            }
        }

        if (alive > 0 && now - startTime < 650) {
            requestAnimationFrame(step);
        } else {
            window.clearTimeout(storeTimer);
            triggerStoreRemoval();
            canvas.remove();
        }
    };

    requestAnimationFrame(step);
}
