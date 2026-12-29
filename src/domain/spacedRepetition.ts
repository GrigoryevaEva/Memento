import type { Card, CardLevel, CardStatus, RepeatInfo, UpdateCardPayload } from './types';

export interface CardLevelConfig {
    intervalMs: number;
    returnLevel: CardLevel;
    percent: number;
}

export const FIRST_LEVEL: CardLevel = 0;
export const LAST_LEVEL: CardLevel = 12;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const CARD_LEVELS: Record<CardLevel, CardLevelConfig> = {
    0: { intervalMs: 0, returnLevel: 0, percent: 0 },
    1: { intervalMs: 20 * MINUTE, returnLevel: 1, percent: 8 },
    2: { intervalMs: 1 * HOUR, returnLevel: 1, percent: 15 },
    3: { intervalMs: 8 * HOUR, returnLevel: 2, percent: 23 },
    4: { intervalMs: 1 * DAY, returnLevel: 2, percent: 31 },
    5: { intervalMs: 2 * DAY, returnLevel: 4, percent: 38 },
    6: { intervalMs: 6 * DAY, returnLevel: 4, percent: 46 },
    7: { intervalMs: 14 * DAY, returnLevel: 4, percent: 54 },
    8: { intervalMs: 30 * DAY, returnLevel: 5, percent: 62 },
    9: { intervalMs: 60 * DAY, returnLevel: 5, percent: 69 },
    10: { intervalMs: 183 * DAY, returnLevel: 5, percent: 77 },
    11: { intervalMs: 365 * DAY, returnLevel: 5, percent: 85 },
    12: { intervalMs: 730 * DAY, returnLevel: 5, percent: 100 },
};

export const CARD_LEVEL_LIST: readonly CardLevel[] = [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
] as const;

export const CARD_LEVEL_INTERVAL_LABELS: Record<CardLevel, string> = {
    0: 'Новая (сразу)',
    1: 'через 20 мин',
    2: 'через 1 час',
    3: 'через 8 часов',
    4: 'через 1 день',
    5: 'через 2 дня',
    6: 'через 6 дней',
    7: 'через 14 дней',
    8: 'через 30 дней',
    9: 'через 60 дней',
    10: 'через 6 мес',
    11: 'через 1 год',
    12: 'через 2 года',
};

export function getCardLevelIntervalLabel(level: CardLevel): string {
    return CARD_LEVEL_INTERVAL_LABELS[clampCardLevel(level)];
}

export function buildInitialRepeatInfo(level: CardLevel, nowMs: number): RepeatInfo {
    const clamped = clampCardLevel(level);
    if (clamped === FIRST_LEVEL) {
        return {
            level: FIRST_LEVEL,
            nextRepeat: 0,
        };
    }

    return {
        level: clamped,
        nextRepeat: nowMs + CARD_LEVELS[clamped].intervalMs,
    };
}

export function clampCardLevel(level: number): CardLevel {
    if (!Number.isFinite(level) || level <= FIRST_LEVEL) return FIRST_LEVEL;
    if (level >= LAST_LEVEL) return LAST_LEVEL;
    return Math.floor(level) as CardLevel;
}

export function isSameLocalDay(tsA: number, tsB: number): boolean {
    const a = new Date(tsA);
    const b = new Date(tsB);
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

export function getCardStatus(card: Card, nowMs: number): CardStatus {
    const level = clampCardLevel(card.repeatInfo.level);
    const nextRepeat = card.repeatInfo.nextRepeat;

    if (level === FIRST_LEVEL) {
        return 'ready';
    }

    if (level < 4) {
        return nextRepeat <= nowMs ? 'overdue' : 'scheduled';
    }

    if (isSameLocalDay(nextRepeat, nowMs)) {
        return 'ready';
    }

    return nextRepeat < nowMs ? 'overdue' : 'scheduled';
}

export function isCardDueForRepetition(card: Card, nowMs: number): boolean {
    const status = getCardStatus(card, nowMs);
    return status === 'ready' || status === 'overdue';
}

export function getCardProgressPercent(card: Card): number {
    const level = clampCardLevel(card.repeatInfo.level);
    return CARD_LEVELS[level].percent;
}

export function buildRememberUpdate(card: Card, nowMs: number): UpdateCardPayload {
    const currentLevel = clampCardLevel(card.repeatInfo.level);
    const nextLevel = Math.min(currentLevel + 1, LAST_LEVEL) as CardLevel;

    return {
        repeatInfo: {
            level: nextLevel,
            nextRepeat: nowMs + CARD_LEVELS[nextLevel].intervalMs,
        },
    };
}

export function buildForgetUpdate(card: Card, nowMs: number): UpdateCardPayload {
    const currentLevel = clampCardLevel(card.repeatInfo.level);
    const returnLevel = CARD_LEVELS[currentLevel].returnLevel;

    return {
        forgetCount: currentLevel === FIRST_LEVEL ? card.forgetCount : card.forgetCount + 1,
        repeatInfo: {
            level: returnLevel,
            nextRepeat: nowMs + CARD_LEVELS[returnLevel].intervalMs,
        },
    };
}
