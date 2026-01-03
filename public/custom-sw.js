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

    // 通知データからURLを取得（相対パスの場合もある）
    const urlToOpen = event.notification.data?.url || '/';

    // 絶対URLに変換（iOSでの挙動安定のため）
    const absoluteUrl = new URL(urlToOpen, self.location.origin).href;

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
            // 1. 既に開いているタブ/ウィンドウがあるか探す
            for (let i = 0; i < clientList.length; i++) {
                const client = clientList[i];

                // 同じオリジン（このアプリ）のウィンドウがあれば
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    // まずフォーカス（前面に出す）
                    return client.focus().then((focusedClient) => {
                        // iOS対策: フォーカスした後に、明示的にそのURLへ遷移(navigate)させる
                        if (focusedClient && 'navigate' in focusedClient) {
                            return focusedClient.navigate(absoluteUrl);
                        }
                    });
                }
            }

            // 2. 開いているウィンドウがなければ、新しく開く
            if (clients.openWindow) {
                return clients.openWindow(absoluteUrl);
            }
        })
    );
});