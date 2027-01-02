import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    applyUpdateAndResetCache,
    checkForUpdate,
    compareSemver,
    initReleaseNotes,
    isNewerVersion,
    LAST_SEEN_VERSION_KEY,
    resetUpdateStateForTests,
    shouldShowReleaseNotes,
    useAppUpdate,
} from './useAppUpdate';

describe('useAppUpdate semver and release notes helpers', () => {
    beforeEach(() => {
        window.localStorage.clear();
        resetUpdateStateForTests();
        vi.restoreAllMocks();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('compares semver versions accurately', () => {
        expect(compareSemver('0.5.0', '0.4.1')).toBe(1);
        expect(compareSemver('0.4.2', '0.4.1')).toBe(1);
        expect(compareSemver('1.0.0', '0.9.9')).toBe(1);
        expect(compareSemver('v0.4.1', '0.4.1')).toBe(0);
        expect(compareSemver('0.4.0', '0.4.1')).toBe(-1);

        expect(isNewerVersion('0.5.0', '0.4.1')).toBe(true);
        expect(isNewerVersion('0.4.1', '0.4.1')).toBe(false);
        expect(isNewerVersion('0.4.0', '0.4.1')).toBe(false);
    });

    it('determines one-time release notes visibility strictly on upgrade', () => {
        expect(shouldShowReleaseNotes(null, '0.4.1')).toBe(false);
        expect(shouldShowReleaseNotes('0.4.1', '0.4.1')).toBe(false);
        expect(shouldShowReleaseNotes('0.5.0', '0.4.1')).toBe(false);
        expect(shouldShowReleaseNotes('0.4.0', '0.4.1')).toBe(true);
    });

    it('does not open release notes on first visit, opens once on upgrade, and never repeats', () => {
        const { isReleaseNotesOpen, closeReleaseNotes } = useAppUpdate();

        // First-ever visit -> records version, does not show modal
        expect(initReleaseNotes('0.4.1')).toBe(false);
        expect(isReleaseNotesOpen.value).toBe(false);
        expect(window.localStorage.getItem(LAST_SEEN_VERSION_KEY)).toBe('0.4.1');

        // User upgrades to 0.5.0 -> opens modal once and persists 0.5.0 immediately
        expect(initReleaseNotes('0.5.0')).toBe(true);
        expect(isReleaseNotesOpen.value).toBe(true);
        expect(window.localStorage.getItem(LAST_SEEN_VERSION_KEY)).toBe('0.5.0');

        closeReleaseNotes();
        expect(isReleaseNotesOpen.value).toBe(false);

        // Subsequent reload on 0.5.0 -> stays closed
        expect(initReleaseNotes('0.5.0')).toBe(false);
        expect(isReleaseNotesOpen.value).toBe(false);
    });

    it('checks version.json and detects newer remote version', async () => {
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                version: '9.9.9',
                highlights: ['Новая страница профиля'],
            }),
        });
        vi.stubGlobal('fetch', fetchMock);

        const { hasUpdate, remoteVersion, remoteHighlights } = useAppUpdate();
        const result = await checkForUpdate({ force: true });

        expect(result.hasUpdate).toBe(true);
        expect(result.version).toBe('9.9.9');
        expect(result.error).toBeNull();
        expect(hasUpdate.value).toBe(true);
        expect(remoteVersion.value).toBe('9.9.9');
        expect(remoteHighlights.value).toEqual(['Новая страница профиля']);
    });

    it('handles version check errors gracefully', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));

        const result = await checkForUpdate({ force: true });
        expect(result.hasUpdate).toBe(false);
        expect(result.error).toBe('Не удалось проверить обновления');
    });

    it('clears CacheStorage, updates SW without unregistering, and reloads with cache-bust param', async () => {
        const deleteMock = vi.fn().mockResolvedValue(true);
        const keysMock = vi.fn().mockResolvedValue(['cache-v1', 'cache-v2']);
        vi.stubGlobal('caches', {
            keys: keysMock,
            delete: deleteMock,
        });

        const postMessageMock = vi.fn();
        const updateMock = vi.fn().mockResolvedValue(undefined);
        const unregisterMock = vi.fn().mockResolvedValue(true);

        Object.defineProperty(navigator, 'serviceWorker', {
            configurable: true,
            value: {
                getRegistration: vi.fn().mockResolvedValue({
                    update: updateMock,
                    unregister: unregisterMock,
                    waiting: { postMessage: postMessageMock },
                }),
            },
        });

        let reloadedUrl = '';
        await applyUpdateAndResetCache((url) => {
            reloadedUrl = url;
        });

        expect(keysMock).toHaveBeenCalledTimes(1);
        expect(deleteMock).toHaveBeenCalledWith('cache-v1');
        expect(deleteMock).toHaveBeenCalledWith('cache-v2');
        expect(updateMock).toHaveBeenCalledTimes(1);
        expect(postMessageMock).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
        expect(unregisterMock).not.toHaveBeenCalled();
        expect(reloadedUrl).toContain('_refresh=');
    });
});
