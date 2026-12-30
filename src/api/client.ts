import { ApiError } from './types';

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface RequestOptions {
    method: HttpMethod;
    endpoint: string;
    body?: unknown;
    params?: Record<string, string | number | boolean | undefined | null>;
    headers?: Record<string, string>;
    timeout?: number;
    skipUnauthorizedHandler?: boolean;
    keepalive?: boolean;
}

const DEFAULT_TIMEOUT_MS = 10000;

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
    unauthorizedHandler = handler;
}

function getBaseUrl(): string {
    return (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
}

function buildUrl(endpoint: string, params?: RequestOptions['params']): string {
    const baseUrl = getBaseUrl();
    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const rawUrl = baseUrl ? `${baseUrl}${normalizedEndpoint}` : normalizedEndpoint;

    const url = rawUrl.startsWith('http')
        ? new URL(rawUrl)
        : new URL(rawUrl, window.location.origin);

    if (params) {
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                url.searchParams.append(key, String(value));
            }
        });
    }

    return url.toString();
}

function extractErrorMessage(body: unknown, status: number): string {
    if (body && typeof body === 'object') {
        const record = body as Record<string, unknown>;
        if (typeof record.message === 'string' && record.message.trim()) {
            return record.message;
        }
        if (typeof record.detail === 'string' && record.detail.trim()) {
            return translateBackendDetail(record.detail);
        }
        if (Array.isArray(record.detail) && record.detail.length > 0) {
            const first = record.detail[0] as Record<string, unknown> | undefined;
            if (first && typeof first.msg === 'string') {
                return `Ошибка валидации: ${first.msg}`;
            }
        }
    }

    if (status === 401) return 'Требуется авторизация';
    if (status === 403) return 'Доступ запрещён';
    if (status === 404) return 'Ресурс не найден';
    if (status === 409) return 'Пользователь с таким логином уже существует';
    if (status === 422) return 'Проверьте корректность заполнения полей';
    if (status >= 500) return 'Ошибка сервера. Попробуйте позже';

    return 'Произошла ошибка при запросе';
}

function translateBackendDetail(detail: string): string {
    const map: Record<string, string> = {
        'Invalid email or password': 'Неверный логин или пароль',
        'Email already registered': 'Пользователь с таким логином уже существует',
        'Not authenticated': 'Сессия истекла. Войдите снова',
        'Section not found': 'Раздел не найден',
        'Card not found': 'Карточка не найдена',
    };
    return map[detail] ?? detail;
}

async function makeRequest<T>(options: RequestOptions): Promise<T> {
    const {
        method,
        endpoint,
        body,
        params,
        headers = {},
        timeout = DEFAULT_TIMEOUT_MS,
        skipUnauthorizedHandler = false,
        keepalive = false,
    } = options;

    const url = buildUrl(endpoint, params);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
        const response = await fetch(url, {
            method,
            credentials: 'include',
            keepalive,
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...headers,
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            let errorBody: unknown = null;
            try {
                errorBody = await response.json();
            } catch {
                // Non-JSON or empty error response
            }

            const message = extractErrorMessage(errorBody, response.status);
            const code =
                errorBody && typeof errorBody === 'object' && 'code' in errorBody
                    ? String((errorBody as Record<string, unknown>).code)
                    : undefined;

            if (response.status === 401 && !skipUnauthorizedHandler && unauthorizedHandler) {
                unauthorizedHandler();
            }

            throw new ApiError(message, response.status, code);
        }

        if (response.status === 204) {
            return undefined as T;
        }

        return (await response.json()) as T;
    } catch (error) {
        clearTimeout(timeoutId);

        if (error instanceof ApiError) {
            throw error;
        }

        if (error instanceof DOMException && error.name === 'AbortError') {
            throw new ApiError('Превышено время ожидания ответа от сервера', 408);
        }

        throw new ApiError('Не удалось связаться с сервером', 0);
    }
}

export const apiClient = {
    get<T>(
        endpoint: string,
        options?: Partial<Omit<RequestOptions, 'method' | 'endpoint' | 'body'>>
    ): Promise<T> {
        return makeRequest<T>({ ...options, method: 'GET', endpoint });
    },

    post<T>(
        endpoint: string,
        body?: unknown,
        options?: Partial<Omit<RequestOptions, 'method' | 'endpoint' | 'body'>>
    ): Promise<T> {
        return makeRequest<T>({ ...options, method: 'POST', endpoint, body });
    },

    patch<T>(
        endpoint: string,
        body?: unknown,
        options?: Partial<Omit<RequestOptions, 'method' | 'endpoint' | 'body'>>
    ): Promise<T> {
        return makeRequest<T>({ ...options, method: 'PATCH', endpoint, body });
    },

    delete<T = void>(
        endpoint: string,
        options?: Partial<Omit<RequestOptions, 'method' | 'endpoint'>>
    ): Promise<T> {
        return makeRequest<T>({ ...options, method: 'DELETE', endpoint });
    },
};
