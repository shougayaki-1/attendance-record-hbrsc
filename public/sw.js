self.addEventListener('push', function (event) {
    if (!event.data) return;

    try {
        const data = event.data.json();

        const title = data.title || 'Attendance';
        const options = {
            body: data.body || '新しいお知らせがあります',
            icon: '/icon-192x192.png', // publicフォルダにこの画像がある前提
            badge: '/icon-192x192.png',
            data: {
                url: data.url || '/'
            },
            tag: 'attendance-notification' // 同じタグの通知をまとめる
        };

        event.waitUntil(
            self.registration.showNotification(title, options)
        );
    } catch (err) {
        console.error('Push notification error:', err);
        // JSONパース等に失敗した場合のフォールバック通知
        const title = 'Attendance';
        const options = {
            body: '新しい通知が届きました',
            icon: '/icon-192x192.png',
            data: { url: '/' }
        };
        event.waitUntil(
            self.registration.showNotification(title, options)
        );
    }
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();

    // 通知に含まれるURL、なければトップページ
    const urlToOpen = event.notification.data?.url || '/';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
            // 既に開いているタブがあればフォーカスする
            for (let i = 0; i < clientList.length; i++) {
                const client = clientList[i];
                // URLが一致するかチェック（完全一致またはパス一致）
                if (client.url.includes(urlToOpen) && 'focus' in client) {
                    return client.focus();
                }
            }
            // 開いていなければ新しいウィンドウで開く
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});