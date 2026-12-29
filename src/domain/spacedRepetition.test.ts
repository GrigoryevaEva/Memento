import { describe, expect, it } from 'vitest';

import {
    buildForgetUpdate,
    buildInitialRepeatInfo,
    buildRememberUpdate,
    type Card,
    CARD_LEVELS,
    clampCardLevel,
    FIRST_LEVEL,
    formatRelativeTimeRu,
    formatWeekDay,
    getCardLevelIntervalLabel,
    getCardProgressPercent,
    getCardStatus,
    isCardDueForRepetition,
    LAST_LEVEL,
} from './index';

function makeCard(overrides: Partial<Card> = {}): Card {
    return {
        id: 'card-1',
        sectionId: 'sec-1',
        name: 'Test card',
        text: 'Some text',
        createdAt: 1700000000000,
        forgetCount: 0,
        repeatInfo: {
            level: 0,
            nextRepeat: 0,
        },
        ...overrides,
    };
}

describe('spacedRepetition domain', () => {
    it('clamps out-of-range levels safely', () => {
        expect(clampCardLevel(-5)).toBe(0);
        expect(clampCardLevel(0)).toBe(0);
        expect(clampCardLevel(7.9)).toBe(7);
        expect(clampCardLevel(12)).toBe(12);
        expect(clampCardLevel(99)).toBe(12);
        expect(clampCardLevel(Number.NaN)).toBe(0);
    });

    it('marks level 0 cards as ready regardless of nextRepeat', () => {
        const now = Date.UTC(2026, 4, 15, 12, 0, 0);
        const card = makeCard({ repeatInfo: { level: 0, nextRepeat: now + 999999 } });

        expect(getCardStatus(card, now)).toBe('ready');
        expect(isCardDueForRepetition(card, now)).toBe(true);
    });

    it('evaluates levels 1..3 strictly against current timestamp', () => {
        const now = Date.UTC(2026, 4, 15, 12, 0, 0);
        const overdueCard = makeCard({ repeatInfo: { level: 2, nextRepeat: now - 1000 } });
        const scheduledCard = makeCard({ repeatInfo: { level: 2, nextRepeat: now + 60_000 } });

        expect(getCardStatus(overdueCard, now)).toBe('overdue');
        expect(isCardDueForRepetition(overdueCard, now)).toBe(true);

        expect(getCardStatus(scheduledCard, now)).toBe('scheduled');
        expect(isCardDueForRepetition(scheduledCard, now)).toBe(false);
    });

    it('marks level >= 4 cards scheduled for today as ready', () => {
        const now = new Date(2026, 4, 15, 10, 0, 0).getTime();
        const laterToday = new Date(2026, 4, 15, 22, 0, 0).getTime();
        const yesterday = new Date(2026, 4, 14, 10, 0, 0).getTime();
        const tomorrow = new Date(2026, 4, 16, 10, 0, 0).getTime();

        expect(
            getCardStatus(makeCard({ repeatInfo: { level: 4, nextRepeat: laterToday } }), now)
        ).toBe('ready');
        expect(
            getCardStatus(makeCard({ repeatInfo: { level: 4, nextRepeat: yesterday } }), now)
        ).toBe('overdue');
        expect(
            getCardStatus(makeCard({ repeatInfo: { level: 4, nextRepeat: tomorrow } }), now)
        ).toBe('scheduled');
    });

    it('advances level on remember including reaching and repeating level 12', () => {
        const now = 1_750_000_000_000;

        const fromZero = buildRememberUpdate(
            makeCard({ repeatInfo: { level: 0, nextRepeat: 0 } }),
            now
        );
        expect(fromZero.repeatInfo).toEqual({
            level: 1,
            nextRepeat: now + CARD_LEVELS[1].intervalMs,
        });

        const fromEleven = buildRememberUpdate(
            makeCard({ repeatInfo: { level: 11, nextRepeat: now } }),
            now
        );
        expect(fromEleven.repeatInfo).toEqual({
            level: LAST_LEVEL,
            nextRepeat: now + CARD_LEVELS[LAST_LEVEL].intervalMs,
        });

        const fromTwelve = buildRememberUpdate(
            makeCard({ repeatInfo: { level: LAST_LEVEL, nextRepeat: now } }),
            now
        );
        expect(fromTwelve.repeatInfo).toEqual({
            level: LAST_LEVEL,
            nextRepeat: now + CARD_LEVELS[LAST_LEVEL].intervalMs,
        });
    });

    it('rolls back level and increments forgetCount on forget (except level 0)', () => {
        const now = 1_750_000_000_000;

        const forgotNew = buildForgetUpdate(
            makeCard({ forgetCount: 0, repeatInfo: { level: FIRST_LEVEL, nextRepeat: 0 } }),
            now
        );
        expect(forgotNew).toEqual({
            forgetCount: 0,
            repeatInfo: { level: 0, nextRepeat: now },
        });

        const forgotLevel6 = buildForgetUpdate(
            makeCard({ forgetCount: 2, repeatInfo: { level: 6, nextRepeat: now } }),
            now
        );
        expect(forgotLevel6).toEqual({
            forgetCount: 3,
            repeatInfo: {
                level: CARD_LEVELS[6].returnLevel,
                nextRepeat: now + CARD_LEVELS[CARD_LEVELS[6].returnLevel].intervalMs,
            },
        });
    });

    it('returns 100% progress for level 12 and 0% for level 0', () => {
        expect(getCardProgressPercent(makeCard({ repeatInfo: { level: 0, nextRepeat: 0 } }))).toBe(
            0
        );
        expect(getCardProgressPercent(makeCard({ repeatInfo: { level: 12, nextRepeat: 0 } }))).toBe(
            100
        );
    });

    it('builds initial repeat info for stage 0 and non-zero stages', () => {
        const now = 1_750_000_000_000;
        expect(buildInitialRepeatInfo(0, now)).toEqual({ level: 0, nextRepeat: 0 });
        expect(buildInitialRepeatInfo(5, now)).toEqual({
            level: 5,
            nextRepeat: now + CARD_LEVELS[5].intervalMs,
        });
        expect(getCardLevelIntervalLabel(0)).toContain('Новая');
        expect(getCardLevelIntervalLabel(5)).toContain('2 дня');
    });
});

describe('dateFormat domain', () => {
    it('formats relative time in Russian', () => {
        const now = Date.UTC(2026, 4, 15, 12, 0, 0);
        expect(formatRelativeTimeRu(now + 10_000, now)).toBe('сейчас');
        expect(formatRelativeTimeRu(now + 2 * 3600_000, now)).toContain('через');
        expect(formatRelativeTimeRu(now - 3 * 86400_000, now)).toContain('назад');
    });

    it('formats weekday in Russian capitalized', () => {
        const monday = new Date(2026, 4, 18, 12, 0, 0).getTime();
        expect(formatWeekDay(monday)).toBe('Понедельник');
    });
});
