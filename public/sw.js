self.addEventListener('push', function (event) {
    if (!event.data) return;

    const data = event.data.json();
    const title = data.title || 'Attendance App';
    const options = {
        body: data.body,
        icon: '/icon-192x192.png', // アイコン画像がある前提（後で配置推奨）
        badge: '/badge-72x72.png', // モノクロアイコン（Androidステータスバー用）
        data: {
            url: data.url || '/'
        }
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();

    const urlToOpen = event.notification.data.url;

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            // 既に開いているタブがあればフォーカス、なければ新規オープン
            for (let i = 0; i < windowClients.length; i++) {
                const client = windowClients[i];
                if (client.url === urlToOpen && 'focus' in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});

// オフラインキャッシュ等のロジックが必要な場合はここに追記
// 今回は通知機能にフォーカスするため最小構成としています