console.log('SW-Logic: Loaded');

self.addEventListener('push', function (event) {
    console.log('SW-Logic: Push Received', event.data);
    if (!event.data) return;

    try {
        const data = event.data.json();
        const title = data.title || 'Attendance';
        const options = {
            body: data.body || '新しいお知らせがあります',
            icon: '/icon-192x192.png',
            // badge: '/icon-192x192.png', // ★削除: Androidでの表示不具合回避のため一旦コメントアウト
            vibrate: [200, 100, 200],    // ★追加: バイブレーションで着信を確認しやすくする
            data: { url: data.url || '/' },
            tag: 'attendance-notification',
            renotify: true
        };

        event.waitUntil(
            self.registration.showNotification(title, options)
        );
    } catch (err) {
        console.error('SW-Logic: Push Processing Error', err);
    }
});

self.addEventListener('notificationclick', function (event) {
    console.log('SW-Logic: Notification Clicked');
    event.notification.close();
    const urlToOpen = new URL(event.notification.data?.url || '/', self.location.origin).href;

    const promiseChain = clients.matchAll({
        type: 'window',
        includeUncontrolled: true
    }).then((windowClients) => {
        for (let i = 0; i < windowClients.length; i++) {
            const client = windowClients[i];
            if (client.url.startsWith(self.location.origin)) {
                return client.focus().then((c) => c ? c.navigate(urlToOpen) : null);
            }
        }
        if (clients.openWindow) return clients.openWindow(urlToOpen);
    });

    event.waitUntil(promiseChain);
});