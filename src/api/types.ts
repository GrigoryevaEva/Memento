export class ApiError extends Error {
    status: number;
    code?: string;

    constructor(message: string, status: number, code?: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
    }
}

export interface UserDTO {
    id: string;
    email: string;
    theme?: 'light' | 'dark';
    created_at: number;
}

export interface DemoUserDTO {
    user: UserDTO;
    email: string;
    password: string;
    seeded: {
        sections: number;
        cards: number;
    };
}

export interface RepeatInfoDTO {
    level: number;
    next_repeat_at: number;
}

export interface CardDTO {
    id: string;
    section_id: string;
    name: string;
    text: string;
    created_at: number;
    forget_count: number;
    is_hidden_from_review?: boolean;
    repeat_info: RepeatInfoDTO;
}

export interface SectionDTO {
    id: string;
    name: string;
    color: string;
    is_hidden_from_review?: boolean;
    cards?: CardDTO[];
}

export interface CreateSectionDTO {
    name: string;
    color: string;
    is_hidden_from_review?: boolean;
}

export interface UpdateSectionDTO {
    name?: string;
    color?: string;
    is_hidden_from_review?: boolean;
}

export interface CreateCardDTO {
    section_id: string;
    name: string;
    text: string;
    forget_count: number;
    is_hidden_from_review?: boolean;
    repeat_info: RepeatInfoDTO;
}

export interface UpdateCardDTO {
    section_id?: string;
    name?: string;
    text?: string;
    forget_count?: number;
    is_hidden_from_review?: boolean;
    repeat_info?: RepeatInfoDTO;
}

export interface NotificationSettingsDTO {
    push_enabled: boolean;
    push_configured: boolean;
    vapid_public_key: string | null;
    subscriptions_count: number;
    calendar_url: string;
    webcal_url: string;
}

export interface PushSubscriptionPayloadDTO {
    endpoint: string;
    keys: {
        p256dh: string;
        auth: string;
    };
    user_agent?: string;
}

export interface PushTestResultDTO {
    sent: number;
    removed: number;
    failed: number;
}
