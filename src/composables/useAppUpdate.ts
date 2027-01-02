import { computed, ref } from 'vue';

export interface VersionManifest {
    version: string;
    highlights?: string[];
}

export interface UpdateCheckResult {
    hasUpdate: boolean;
    version: string | null;
    error: string | null;
}

export const LAST_SEEN_VERSION_KEY = 'memento-last-seen-version';
const CHECK_THROTTLE_MS = 10 * 60 * 1000;
const REFRESH_PARAM = '_refresh';

function parseSemverParts(version: string): [number, number, number] {
    const cleaned = version.trim().replace(/^v/i, '').split('-')[0] || '';
    const parts = cleaned.split('.').map((part) => {
        const parsed = Number.parseInt(part, 10);
        return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    });
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function compareSemver(a: string, b: string): number {
    const [aMaj, aMin, aPatch] = parseSemverParts(a);
    const [bMaj, bMin, bPatch] = parseSemverParts(b);

    if (aMaj !== bMaj) return aMaj > bMaj ? 1 : -1;
    if (aMin !== bMin) return aMin > bMin ? 1 : -1;
    if (aPatch !== bPatch) return aPatch > bPatch ? 1 : -1;
    return 0;
}

export function isNewerVersion(remoteVersion: string, currentVersion: string): boolean {
    if (!remoteVersion || !currentVersion) return false;
    return compareSemver(remoteVersion, currentVersion) > 0;
}

export function shouldShowReleaseNotes(
    lastSeenVersion: string | null,
    currentVersion: string
): boolean {
    if (!lastSeenVersion || !currentVersion) return false;
    return compareSemver(currentVersion, lastSeenVersion) > 0;
}

const currentVersion =
    typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : '0.0.0';
const currentReleaseNotes: string[] =
    typeof __APP_RELEASE_NOTES__ !== 'undefined' && Array.isArray(__APP_RELEASE_NOTES__)
        ? __APP_RELEASE_NOTES__
        : [];

const remoteVersion = ref<string | null>(null);
const remoteHighlights = ref<string[]>([]);
const isChecking = ref(false);
const isUpdating = ref(false);
const lastCheckedAt = ref<number | null>(null);
const checkError = ref<string | null>(null);
const isReleaseNotesOpen = ref(false);

const hasUpdate = computed(() =>
    Boolean(remoteVersion.value && isNewerVersion(remoteVersion.value, currentVersion))
);

function getVersionManifestUrl(): string {
    const base = import.meta.env.BASE_URL || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return `${normalizedBase}version.json?t=${Date.now()}`;
}

export function cleanupRefreshQueryParam(): void {
    if (typeof window === 'undefined' || !window.location?.search) return;
    try {
        const url = new URL(window.location.href);
        if (!url.searchParams.has(REFRESH_PARAM)) return;
        url.searchParams.delete(REFRESH_PARAM);
        const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState(window.history.state, '', cleanUrl);
    } catch {
        // ignore URL parsing errors
    }
}

export function initReleaseNotes(versionOverride?: string): boolean {
    if (typeof window === 'undefined') return false;
    const version = versionOverride ?? currentVersion;
    try {
        const lastSeen = window.localStorage.getItem(LAST_SEEN_VERSION_KEY);
        if (lastSeen === null) {
            window.localStorage.setItem(LAST_SEEN_VERSION_KEY, version);
            return false;
        }
        if (shouldShowReleaseNotes(lastSeen, version)) {
            window.localStorage.setItem(LAST_SEEN_VERSION_KEY, version);
            isReleaseNotesOpen.value = true;
            return true;
        }
        if (lastSeen !== version) {
            window.localStorage.setItem(LAST_SEEN_VERSION_KEY, version);
        }
        return false;
    } catch {
        return false;
    }
}

export async function checkForUpdate(options?: { force?: boolean }): Promise<UpdateCheckResult> {
    const force = Boolean(options?.force);
    const now = Date.now();

    if (!force && lastCheckedAt.value !== null && now - lastCheckedAt.value < CHECK_THROTTLE_MS) {
        return {
            hasUpdate: hasUpdate.value,
            version: remoteVersion.value,
            error: null,
        };
    }

    if (isChecking.value) {
        return {
            hasUpdate: hasUpdate.value,
            version: remoteVersion.value,
            error: null,
        };
    }

    isChecking.value = true;
    checkError.value = null;

    try {
        const response = await fetch(getVersionManifestUrl(), {
            cache: 'no-store',
            headers: {
                'Cache-Control': 'no-cache',
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as Partial<VersionManifest>;
        if (typeof data?.version !== 'string' || !data.version.trim()) {
            throw new Error('Invalid version manifest');
        }

        const nextVersion = data.version.trim();
        remoteVersion.value = nextVersion;
        remoteHighlights.value = Array.isArray(data.highlights)
            ? data.highlights.filter((item): item is string => typeof item === 'string')
            : [];
        lastCheckedAt.value = Date.now();

        return {
            hasUpdate: isNewerVersion(nextVersion, currentVersion),
            version: nextVersion,
            error: null,
        };
    } catch {
        const message = 'Не удалось проверить обновления';
        checkError.value = message;
        return {
            hasUpdate: hasUpdate.value,
            version: remoteVersion.value,
            error: message,
        };
    } finally {
        isChecking.value = false;
    }
}

export async function applyUpdateAndResetCache(reloadFn?: (url: string) => void): Promise<void> {
    if (isUpdating.value) return;
    isUpdating.value = true;

    try {
        if (typeof window !== 'undefined' && 'caches' in window) {
            try {
                const keys = await window.caches.keys();
                await Promise.all(keys.map((key) => window.caches.delete(key)));
            } catch {
                // ignore cache storage errors
            }
        }

        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            try {
                const registration = await navigator.serviceWorker.getRegistration();
                if (registration) {
                    await registration.update();
                    if (registration.waiting) {
                        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
                    }
                }
            } catch {
                // ignore service worker update errors; preserve push subscription by never unregistering
            }
        }

        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.set(REFRESH_PARAM, String(Date.now()));
            const targetUrl = url.toString();
            if (reloadFn) {
                reloadFn(targetUrl);
            } else {
                window.location.replace(targetUrl);
            }
        }
    } finally {
        isUpdating.value = false;
    }
}

export function openReleaseNotes(): void {
    isReleaseNotesOpen.value = true;
}

export function closeReleaseNotes(): void {
    isReleaseNotesOpen.value = false;
}

export function initUpdateChecks(): () => void {
    cleanupRefreshQueryParam();
    initReleaseNotes();
    void checkForUpdate();

    const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
            void checkForUpdate();
        }
    };

    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
        if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        }
    };
}

export function resetUpdateStateForTests(): void {
    remoteVersion.value = null;
    remoteHighlights.value = [];
    isChecking.value = false;
    isUpdating.value = false;
    lastCheckedAt.value = null;
    checkError.value = null;
    isReleaseNotesOpen.value = false;
}

export function useAppUpdate() {
    return {
        currentVersion,
        currentReleaseNotes,
        remoteVersion,
        remoteHighlights,
        hasUpdate,
        isChecking,
        isUpdating,
        lastCheckedAt,
        checkError,
        isReleaseNotesOpen,
        checkForUpdate,
        applyUpdateAndResetCache,
        openReleaseNotes,
        closeReleaseNotes,
        initReleaseNotes,
        initUpdateChecks,
    };
}
