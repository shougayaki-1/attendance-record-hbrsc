// インストール時に即座にアクティブにする
self.addEventListener('install', function (event) {
    self.skipWaiting();
});

self.addEventListener('activate', function (event) {
    event.waitUntil(clients.claim());
});

self.addEventListener('push', function (event) {
    if (!event.data) return;

    try {
        const data = event.data.json();
        const title = data.title || 'Attendance';

        const options = {
            body: data.body || '新しいお知らせがあります',
            icon: '/icon-192x192.png',
            badge: '/icon-192x192.png',
            data: {
                url: data.url || '/'
            },
            tag: 'attendance-notification',
            renotify: true
        };

        event.waitUntil(
            self.registration.showNotification(title, options)
        );
    } catch (err) {
        console.error('Push error:', err);
    }
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();

    // URLを絶対パスに変換
    const urlToOpen = new URL(event.notification.data?.url || '/', self.location.origin).href;

    const promiseChain = clients.matchAll({
        type: 'window',
        includeUncontrolled: true
    }).then((windowClients) => {
        // 1. 既に開いているPWAのウィンドウを探す
        let matchingClient = null;

        for (let i = 0; i < windowClients.length; i++) {
            const client = windowClients[i];
            // 同じオリジン（ドメイン）なら対象とする
            if (client.url.startsWith(self.location.origin)) {
                matchingClient = client;
                break;
            }
        }

        if (matchingClient) {
            // ウィンドウが見つかったらフォーカスし、その後ページ遷移させる
            return matchingClient.focus()
                .then((client) => {
                    // navigateが存在する場合のみ実行
                    return client ? client.navigate(urlToOpen) : null;
                })
                .catch(() => {
                    // 失敗した場合は新規で開く保険
                    if (clients.openWindow) return clients.openWindow(urlToOpen);
                });
        }

        // 2. 見つからなければ新しく開く
        if (clients.openWindow) {
            return clients.openWindow(urlToOpen);
        }
    });

    event.waitUntil(promiseChain);
});