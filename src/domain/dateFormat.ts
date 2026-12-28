import type { Card } from './types';

const rtfRu = new Intl.RelativeTimeFormat('ru', { numeric: 'auto' });

export function formatDateOnly(tsMs: number): string {
    return new Date(tsMs).toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
}

export function formatTimeWithDate(tsMs: number): string {
    const date = new Date(tsMs);
    const time = date.toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
    });
    return `${time} (${formatDateOnly(tsMs)})`;
}

export function formatDayMonth(tsMs: number): string {
    return new Date(tsMs).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
    });
}

export function formatWeekDay(tsMs: number): string {
    const raw = new Date(tsMs).toLocaleDateString('ru-RU', {
        weekday: 'long',
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatCardRepeatDate(card: Card): string {
    if (card.repeatInfo.level < 4) {
        return formatTimeWithDate(card.repeatInfo.nextRepeat);
    }
    return formatDateOnly(card.repeatInfo.nextRepeat);
}

export function formatRelativeTimeRu(targetMs: number, nowMs: number): string {
    const diffSec = Math.round((targetMs - nowMs) / 1000);
    const absSec = Math.abs(diffSec);

    if (absSec < 60) {
        return 'сейчас';
    }

    const diffMin = Math.round(diffSec / 60);
    if (Math.abs(diffMin) < 60) {
        return rtfRu.format(diffMin, 'minute');
    }

    const diffHours = Math.round(diffSec / 3600);
    if (Math.abs(diffHours) < 24) {
        return rtfRu.format(diffHours, 'hour');
    }

    const diffDays = Math.round(diffSec / 86400);
    if (Math.abs(diffDays) < 30) {
        return rtfRu.format(diffDays, 'day');
    }

    const diffMonths = Math.round(diffDays / 30);
    if (Math.abs(diffMonths) < 12) {
        return rtfRu.format(diffMonths, 'month');
    }

    const diffYears = Math.round(diffDays / 365);
    return rtfRu.format(diffYears, 'year');
}
