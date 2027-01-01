import {
    type Card,
    clampCardLevel,
    type CreateCardPayload,
    type CreateSectionPayload,
    FIRST_LEVEL,
    type Section,
    SECTION_COLORS,
    type SectionColor,
    type UpdateCardPayload,
    type UpdateSectionPayload,
    type User,
} from '@/domain';

import type {
    CardDTO,
    CreateCardDTO,
    CreateSectionDTO,
    SectionDTO,
    UpdateCardDTO,
    UpdateSectionDTO,
    UserDTO,
} from './types';

const MS_THRESHOLD = 1_000_000_000_000;

const HEX_COLOR_FALLBACK: Record<string, SectionColor> = {
    '#3b82f6': 'blue',
    '#2563eb': 'blue',
    '#22c55e': 'green',
    '#16a34a': 'green',
    '#a855f7': 'purple',
    '#9333ea': 'purple',
    '#ec4899': 'pink',
    '#f472b6': 'pink',
    '#eab308': 'yellow',
    '#facc15': 'yellow',
    '#f97316': 'orange',
    '#fb923c': 'orange',
};

export function toMsTimestamp(raw: number): number {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return raw < MS_THRESHOLD ? raw * 1000 : raw;
}

export function toApiTimestamp(ms: number): number {
    if (!Number.isFinite(ms) || ms <= 0) return 0;
    return ms >= MS_THRESHOLD ? Math.floor(ms / 1000) : Math.floor(ms);
}

export function normalizeSectionColor(rawColor: string): SectionColor {
    const normalized = rawColor.trim().toLowerCase();
    if ((SECTION_COLORS as readonly string[]).includes(normalized)) {
        return normalized as SectionColor;
    }
    return HEX_COLOR_FALLBACK[normalized] ?? 'purple';
}

export function mapUserFromDTO(dto: UserDTO): User {
    return {
        id: dto.id,
        email: dto.email,
        theme: dto.theme === 'dark' ? 'dark' : 'light',
        createdAt: toMsTimestamp(dto.created_at),
    };
}

export function mapSectionFromDTO(dto: SectionDTO): Section {
    return {
        id: dto.id,
        name: dto.name,
        color: normalizeSectionColor(dto.color),
        isHiddenFromReview: Boolean(dto.is_hidden_from_review),
    };
}

export function mapCreateSectionToDTO(payload: CreateSectionPayload): CreateSectionDTO {
    const dto: CreateSectionDTO = {
        name: payload.name,
        color: payload.color,
    };
    if (payload.isHiddenFromReview !== undefined) {
        dto.is_hidden_from_review = payload.isHiddenFromReview;
    }
    return dto;
}

export function mapUpdateSectionToDTO(payload: UpdateSectionPayload): UpdateSectionDTO {
    const dto: UpdateSectionDTO = {};
    if (payload.name !== undefined) dto.name = payload.name;
    if (payload.color !== undefined) dto.color = payload.color;
    if (payload.isHiddenFromReview !== undefined) {
        dto.is_hidden_from_review = payload.isHiddenFromReview;
    }
    return dto;
}

export function mapCardFromDTO(dto: CardDTO): Card {
    return {
        id: dto.id,
        sectionId: dto.section_id,
        name: dto.name,
        text: dto.text,
        createdAt: toMsTimestamp(dto.created_at),
        forgetCount: dto.forget_count,
        isHiddenFromReview: Boolean(dto.is_hidden_from_review),
        repeatInfo: {
            level: clampCardLevel(dto.repeat_info.level),
            nextRepeat: toMsTimestamp(dto.repeat_info.next_repeat_at),
        },
    };
}

export function mapSectionsWithCardsFromDTO(rawSections: SectionDTO[]): {
    sections: Section[];
    cards: Card[];
} {
    const sections: Section[] = [];
    const cards: Card[] = [];

    for (const rawSection of rawSections) {
        sections.push(mapSectionFromDTO(rawSection));
        if (Array.isArray(rawSection.cards)) {
            for (const rawCard of rawSection.cards) {
                cards.push(mapCardFromDTO(rawCard));
            }
        }
    }

    return { sections, cards };
}

export function mapCreateCardToDTO(payload: CreateCardPayload): CreateCardDTO {
    const dto: CreateCardDTO = {
        section_id: payload.sectionId,
        name: payload.name,
        text: payload.text,
        forget_count: payload.forgetCount ?? 0,
        repeat_info: {
            level: payload.repeatInfo?.level ?? FIRST_LEVEL,
            next_repeat_at: toApiTimestamp(payload.repeatInfo?.nextRepeat ?? 0),
        },
    };
    if (payload.isHiddenFromReview !== undefined) {
        dto.is_hidden_from_review = payload.isHiddenFromReview;
    }
    return dto;
}

export function mapUpdateCardToDTO(payload: UpdateCardPayload): UpdateCardDTO {
    const dto: UpdateCardDTO = {};

    if (payload.sectionId !== undefined) dto.section_id = payload.sectionId;
    if (payload.name !== undefined) dto.name = payload.name;
    if (payload.text !== undefined) dto.text = payload.text;
    if (payload.forgetCount !== undefined) dto.forget_count = payload.forgetCount;
    if (payload.isHiddenFromReview !== undefined) {
        dto.is_hidden_from_review = payload.isHiddenFromReview;
    }
    if (payload.repeatInfo !== undefined) {
        dto.repeat_info = {
            level: payload.repeatInfo.level,
            next_repeat_at: toApiTimestamp(payload.repeatInfo.nextRepeat),
        };
    }

    return dto;
}
