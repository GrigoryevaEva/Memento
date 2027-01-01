import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    apiClient,
    ApiError,
    mapCardFromDTO,
    mapCreateCardToDTO,
    mapSectionsWithCardsFromDTO,
    mapUpdateCardToDTO,
    normalizeSectionColor,
    setUnauthorizedHandler,
    toApiTimestamp,
    toMsTimestamp,
} from './index';

describe('API mappers', () => {
    it('normalizes both Unix seconds and legacy milliseconds to milliseconds', () => {
        expect(toMsTimestamp(0)).toBe(0);
        expect(toMsTimestamp(1_770_000_000)).toBe(1_770_000_000_000);
        expect(toMsTimestamp(1_770_000_000_000)).toBe(1_770_000_000_000);
    });

    it('converts milliseconds to Unix seconds for backend writes', () => {
        expect(toApiTimestamp(0)).toBe(0);
        expect(toApiTimestamp(1_770_000_000_500)).toBe(1_770_000_000);
    });

    it('maps valid section colors and hex fallbacks from demo_seed.json', () => {
        expect(normalizeSectionColor('pink')).toBe('pink');
        expect(normalizeSectionColor('#3b82f6')).toBe('blue');
        expect(normalizeSectionColor('#22c55e')).toBe('green');
        expect(normalizeSectionColor('unknown')).toBe('purple');
    });

    it('normalizes sections and nested cards cleanly', () => {
        const result = mapSectionsWithCardsFromDTO([
            {
                id: 's1',
                name: 'English',
                color: '#3b82f6',
                cards: [
                    {
                        id: 'c1',
                        section_id: 's1',
                        name: 'Hello',
                        text: 'Привет',
                        created_at: 1_770_000_000,
                        forget_count: 1,
                        repeat_info: { level: 2, next_repeat_at: 1_770_100_000 },
                    },
                ],
            },
        ]);

        expect(result.sections).toEqual([
            { id: 's1', name: 'English', color: 'blue', isHiddenFromReview: false },
        ]);
        expect(result.cards).toEqual([
            {
                id: 'c1',
                sectionId: 's1',
                name: 'Hello',
                text: 'Привет',
                createdAt: 1_770_000_000_000,
                forgetCount: 1,
                isHiddenFromReview: false,
                repeatInfo: { level: 2, nextRepeat: 1_770_100_000_000 },
            },
        ]);
    });

    it('denormalizes create card payload to snake_case with Unix seconds', () => {
        const dto = mapCreateCardToDTO({
            sectionId: 's1',
            name: 'Card',
            text: 'Body',
            isHiddenFromReview: true,
            repeatInfo: { level: 1, nextRepeat: 1_770_000_000_000 },
        });

        expect(dto).toEqual({
            section_id: 's1',
            name: 'Card',
            text: 'Body',
            forget_count: 0,
            is_hidden_from_review: true,
            repeat_info: { level: 1, next_repeat_at: 1_770_000_000 },
        });

        expect(mapUpdateCardToDTO({ isHiddenFromReview: false })).toEqual({
            is_hidden_from_review: false,
        });
    });

    it('clamps invalid card levels from API', () => {
        const card = mapCardFromDTO({
            id: 'c1',
            section_id: 's1',
            name: 'A',
            text: 'B',
            created_at: 1_770_000_000,
            forget_count: 0,
            repeat_info: { level: 99, next_repeat_at: 0 },
        });
        expect(card.repeatInfo.level).toBe(12);
    });
});

describe('apiClient', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        setUnauthorizedHandler(null);
    });

    it('extracts and translates FastAPI detail error message', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
            new Response(JSON.stringify({ detail: 'Invalid email or password' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' },
            })
        );

        await expect(
            apiClient.post(
                '/api/auth/login',
                { email: 'a', password: 'b' },
                { skipUnauthorizedHandler: true }
            )
        ).rejects.toMatchObject({
            name: 'ApiError',
            status: 401,
            message: 'Неверный логин или пароль',
        });
    });

    it('invokes unauthorized handler on 401 when not skipped', async () => {
        const onUnauthorized = vi.fn();
        setUnauthorizedHandler(onUnauthorized);

        vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
            new Response(JSON.stringify({ detail: 'Not authenticated' }), { status: 401 })
        );

        await expect(apiClient.get('/api/section')).rejects.toBeInstanceOf(ApiError);
        expect(onUnauthorized).toHaveBeenCalledTimes(1);
    });

    it('handles 204 No Content without parsing JSON', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 204 }));
        await expect(apiClient.delete('/api/card/1')).resolves.toBeUndefined();
    });
});
