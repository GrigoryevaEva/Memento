import { computed, ref } from 'vue';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'memento-theme';

export const THEME_COLORS = {
    light: {
        canvas: '#f5f2eb',
        surface: '#fffdf9',
    },
    dark: {
        canvas: '#181b22',
        surface: '#222631',
    },
} as const;

function detectInitialTheme(): ThemeMode {
    if (typeof window === 'undefined') return 'light';
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === 'dark' || saved === 'light') {
            return saved;
        }
    } catch {
        // ignore storage errors
    }
    return 'light';
}

const theme = ref<ThemeMode>(detectInitialTheme());
const isHeaderVisible = ref(false);

function applyThemeColorMeta(mode: ThemeMode, headerVisible: boolean) {
    if (typeof document === 'undefined') return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const color = headerVisible ? THEME_COLORS[mode].surface : THEME_COLORS[mode].canvas;
    meta.setAttribute('content', color);
}

function applyThemeAttribute(mode: ThemeMode) {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', mode);
    applyThemeColorMeta(mode, isHeaderVisible.value);
}

function persistTheme(mode: ThemeMode) {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
        // ignore storage errors
    }
}

export function useTheme() {
    const isDark = computed(() => theme.value === 'dark');

    const initTheme = () => {
        const initial = detectInitialTheme();
        theme.value = initial;
        applyThemeAttribute(initial);
    };

    const setTheme = (mode: ThemeMode) => {
        theme.value = mode;
        applyThemeAttribute(mode);
        persistTheme(mode);
    };

    const syncThemeColor = (headerVisible: boolean) => {
        isHeaderVisible.value = headerVisible;
        applyThemeColorMeta(theme.value, headerVisible);
    };

    const toggleTheme = (ev?: MouseEvent, onChanged?: (next: ThemeMode) => void) => {
        const next: ThemeMode = theme.value === 'dark' ? 'light' : 'dark';
        const x = ev ? ev.clientX : window.innerWidth - 44;
        const y = ev ? ev.clientY : 44;
        const maxR = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
        );

        const apply = () => {
            setTheme(next);
            onChanged?.(next);
        };

        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const doc = document as Document & {
            startViewTransition?: (cb: () => void) => { ready: Promise<void> };
        };

        if (!prefersReducedMotion && typeof doc.startViewTransition === 'function') {
            const vt = doc.startViewTransition(apply);
            vt.ready
                .then(() => {
                    document.documentElement.animate(
                        {
                            clipPath: [
                                `circle(0px at ${x}px ${y}px)`,
                                `circle(${maxR}px at ${x}px ${y}px)`,
                            ],
                        },
                        {
                            duration: 480,
                            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                            pseudoElement: '::view-transition-new(root)',
                        }
                    );
                })
                .catch(() => {
                    // ignore transition interruption
                });
        } else {
            const wave = document.getElementById('themeWave');
            apply();
            if (!prefersReducedMotion && wave && typeof wave.animate === 'function') {
                wave.style.background = next === 'dark' ? '#12151B' : '#F5F2EB';
                wave.animate(
                    [
                        { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.35 },
                        { clipPath: `circle(${maxR}px at ${x}px ${y}px)`, opacity: 0 },
                    ],
                    { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
                );
            }
        }
    };

    return {
        theme,
        isDark,
        initTheme,
        setTheme,
        syncThemeColor,
        toggleTheme,
    };
}
