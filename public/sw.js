/* Memento Service Worker for Web Push notifications */

self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('push', (event) => {
    let payload = {
        title: 'Memento — пора повторить',
        body: 'Есть карточки, готовые к повторению.',
        url: '/repetition',
        tag: 'memento-due-cards',
        renotify: true,
    };

    if (event.data) {
        try {
            const parsed = event.data.json();
            if (parsed && typeof parsed === 'object') {
                payload = { ...payload, ...parsed };
            }
        } catch {
            const text = event.data.text();
            if (text) {
                payload.body = text;
            }
        }
    }

    event.waitUntil(
        self.registration.showNotification(payload.title, {
            body: payload.body,
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-192.png',
            tag: payload.tag || 'memento-due-cards',
            renotify: Boolean(payload.renotify),
            data: {
                url: payload.url || '/repetition',
            },
        })
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = (event.notification.data && event.notification.data.url) || '/repetition';

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
            const absoluteTarget = new URL(targetUrl, self.location.origin).href;

            for (const client of clientsList) {
                if ('focus' in client) {
                    if (client.url === absoluteTarget) {
                        return client.focus();
                    }
                    if (client.url.startsWith(self.location.origin) && 'navigate' in client) {
                        return client.navigate(absoluteTarget).then(() => client.focus());
                    }
                }
            }

            if (self.clients.openWindow) {
                return self.clients.openWindow(absoluteTarget);
            }
            return undefined;
        })
    );
});
