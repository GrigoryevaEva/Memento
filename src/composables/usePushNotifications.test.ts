import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPinia, setActivePinia } from 'pinia';

import NotificationSettingsModal from '@/shared/ui/components/NotificationSettingsModal.vue';

import { NotificationApi, type NotificationSettingsDTO } from '@/api';

import {
    buildGoogleCalendarSubscribeUrl,
    detectIosNeedsStandalone,
    urlBase64ToUint8Array,
    usePushNotifications,
} from './usePushNotifications';

const mockSettings: NotificationSettingsDTO = {
    push_enabled: false,
    push_configured: true,
    vapid_public_key:
        'BN0Ktx-j5wz8VVQgO4B4EPaAWW6ePXeyHOKD7ncEP9ZpXjvdqFteWg8hh1MRu951WznAxXn0hFpBU3vLhArZvO8',
    subscriptions_count: 0,
    calendar_url: 'https://memento.example.com/api/calendar/token123.ics',
    webcal_url: 'webcal://memento.example.com/api/calendar/token123.ics',
};

describe('usePushNotifications helpers', () => {
    it('decodes base64url VAPID public key to Uint8Array', () => {
        const bytes = urlBase64ToUint8Array('SGVsbG8');
        expect(Array.from(bytes)).toEqual([72, 101, 108, 108, 111]);
    });

    it('builds Google Calendar subscription link from webcal URL', () => {
        const url = buildGoogleCalendarSubscribeUrl(
            'webcal://memento.example.com/api/calendar/abc.ics'
        );
        expect(url).toBe(
            'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fmemento.example.com%2Fapi%2Fcalendar%2Fabc.ics'
        );
    });

    it('detects iOS Safari needing standalone install', () => {
        const originalUA = navigator.userAgent;
        Object.defineProperty(navigator, 'userAgent', {
            value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
            configurable: true,
        });
        expect(detectIosNeedsStandalone()).toBe(true);

        Object.defineProperty(navigator, 'userAgent', {
            value: originalUA,
            configurable: true,
        });
    });
});

describe('usePushNotifications composable & modal', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        vi.restoreAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('loads settings and rotates calendar link', async () => {
        vi.spyOn(NotificationApi, 'getSettings').mockResolvedValue(mockSettings);
        vi.spyOn(NotificationApi, 'rotateCalendarToken').mockResolvedValue({
            ...mockSettings,
            calendar_url: 'https://memento.example.com/api/calendar/newtoken.ics',
            webcal_url: 'webcal://memento.example.com/api/calendar/newtoken.ics',
        });

        const composable = usePushNotifications();
        await composable.loadSettings();
        expect(composable.settings.value?.calendar_url).toBe(mockSettings.calendar_url);

        const rotated = await composable.rotateCalendarUrl();
        expect(rotated).toBe(true);
        expect(composable.settings.value?.calendar_url).toContain('newtoken.ics');
    });

    it('renders NotificationSettingsModal with Apple/iOS and Google Calendar links', async () => {
        vi.spyOn(NotificationApi, 'getSettings').mockResolvedValue(mockSettings);

        const wrapper = mount(NotificationSettingsModal, {
            global: {
                stubs: {
                    Teleport: true,
                },
            },
        });

        await (wrapper.vm as unknown as { open: () => Promise<void> }).open();
        await wrapper.vm.$nextTick();

        expect(wrapper.text()).toContain('Уведомления о повторениях');
        expect(wrapper.text()).toContain('Push-уведомления (PWA)');
        expect(wrapper.text()).toContain('Apple / iOS Календарь');
        expect(wrapper.text()).toContain('Google Календарь');

        const appleLink = wrapper.find('a[href^="webcal://"]');
        expect(appleLink.exists()).toBe(true);
        expect(appleLink.attributes('href')).toBe(mockSettings.webcal_url);

        const googleLink = wrapper.find('a[href^="https://calendar.google.com/"]');
        expect(googleLink.exists()).toBe(true);
    });
});
