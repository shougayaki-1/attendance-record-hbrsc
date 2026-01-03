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

        // アイコンパスは絶対パスで指定することを推奨
        // ※Vercel等の環境によっては相対パスが解決できない場合があるため
        const options = {
            body: data.body || '新しいお知らせがあります',
            icon: '/icon-192x192.png',
            badge: '/icon-192x192.png', // Androidのステータスバー用
            data: {
                url: data.url || '/'
            },
            tag: 'attendance-notification',
            renotify: true // 同じタグでも音/バイブレーションを鳴らす
        };

        // waitUntilでラップすることで、通知が表示されるまでSWを終了させない
        event.waitUntil(
            self.registration.showNotification(title, options)
                .catch(err => {
                    console.error('Show notification failed:', err);
                    // アイコン等が原因で失敗した場合のフォールバック（最低限のオプションで再試行）
                    return self.registration.showNotification(title, {
                        body: options.body,
                        data: options.data
                    });
                })
        );
    } catch (err) {
        console.error('Push handling error:', err);
        // JSONパース失敗時などの緊急通知
        event.waitUntil(
            self.registration.showNotification('Attendance', {
                body: '新しい通知が届きました'
            })
        );
    }
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    const urlToOpen = event.notification.data?.url || '/';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
            for (let i = 0; i < clientList.length; i++) {
                const client = clientList[i];
                if (client.url.includes(urlToOpen) && 'focus' in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});