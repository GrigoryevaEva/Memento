export const SECTION_COLORS = [
    'blue',
    'green',
    'orange',
    'purple',
    'yellow',
    'olive',
    'burgundy',
    'pink',
] as const;

export type SectionColor = (typeof SECTION_COLORS)[number];

export type CardLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type CardStatus = 'ready' | 'overdue' | 'scheduled';

export type ThemePreference = 'light' | 'dark';

export interface User {
    id: string;
    email: string;
    theme?: ThemePreference;
    createdAt: number;
}

export interface AuthCredentials {
    email: string;
    password: string;
}

export interface Section {
    id: string;
    name: string;
    color: SectionColor;
    isHiddenFromReview?: boolean;
}

export interface CreateSectionPayload {
    name: string;
    color: SectionColor;
    isHiddenFromReview?: boolean;
}

export interface UpdateSectionPayload {
    name?: string;
    color?: SectionColor;
    isHiddenFromReview?: boolean;
}

export interface RepeatInfo {
    level: CardLevel;
    nextRepeat: number;
}

export interface Card {
    id: string;
    sectionId: string;
    name: string;
    text: string;
    createdAt: number;
    forgetCount: number;
    isHiddenFromReview?: boolean;
    repeatInfo: RepeatInfo;
}

export interface CreateCardPayload {
    sectionId: string;
    name: string;
    text: string;
    forgetCount?: number;
    isHiddenFromReview?: boolean;
    repeatInfo?: RepeatInfo;
}

export interface UpdateCardPayload {
    sectionId?: string;
    name?: string;
    text?: string;
    forgetCount?: number;
    isHiddenFromReview?: boolean;
    repeatInfo?: RepeatInfo;
}
