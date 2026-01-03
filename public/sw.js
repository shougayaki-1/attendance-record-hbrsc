self.addEventListener('push', function (event) {
    if (!event.data) return;

    const data = event.data.json();
    const title = data.title || 'Attendance App';
    const options = {
        body: data.body || '新しいお知らせがあります',
        icon: '/icon-192x192.png', // アイコン画像のパス
        badge: '/icon-192x192.png', // Androidのステータスバー用アイコン
        data: {
            url: data.url || '/'
        },
        // 同じタグの通知は上書きする（必要に応じて変更）
        tag: 'attendance-notification'
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();

    const urlToOpen = event.notification.data.url;

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
            // 既に開いているタブがあればフォーカスする
            for (let i = 0; i < clientList.length; i++) {
                const client = clientList[i];
                if (client.url === urlToOpen && 'focus' in client) {
                    return client.focus();
                }
            }
            // なければ新しいウィンドウを開く
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});