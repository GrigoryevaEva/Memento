import { defineStore } from 'pinia';
import { ref } from 'vue';

export type NotificationType = 'error' | 'success' | 'info';

export interface NotificationAction {
    actionLabel: string;
    onAction: () => void;
}

export interface NotificationItem {
    id: number;
    type: NotificationType;
    message: string;
    actionLabel?: string;
    onAction?: () => void;
}

const AUTO_DISMISS_MS = 4500;

export const useNotificationStore = defineStore('notifications', () => {
    const items = ref<NotificationItem[]>([]);
    let nextId = 1;
    const timers = new Map<number, ReturnType<typeof setTimeout>>();

    const dismiss = (id: number) => {
        const timer = timers.get(id);
        if (timer) {
            clearTimeout(timer);
            timers.delete(id);
        }
        items.value = items.value.filter((item) => item.id !== id);
    };

    const push = (
        type: NotificationType,
        message: string,
        durationMs = AUTO_DISMISS_MS,
        action?: NotificationAction
    ) => {
        const id = nextId++;
        items.value.push({
            id,
            type,
            message,
            actionLabel: action?.actionLabel,
            onAction: action?.onAction,
        });

        if (durationMs > 0) {
            const timer = setTimeout(() => dismiss(id), durationMs);
            timers.set(id, timer);
        }

        return id;
    };

    const notifyError = (message: string, action?: NotificationAction) =>
        push('error', message, AUTO_DISMISS_MS, action);
    const notifySuccess = (message: string, action?: NotificationAction) =>
        push('success', message, AUTO_DISMISS_MS, action);
    const notifyInfo = (message: string, action?: NotificationAction) =>
        push('info', message, AUTO_DISMISS_MS, action);

    const clear = () => {
        timers.forEach((timer) => clearTimeout(timer));
        timers.clear();
        items.value = [];
    };

    return {
        items,
        push,
        dismiss,
        notifyError,
        notifySuccess,
        notifyInfo,
        clear,
    };
});
