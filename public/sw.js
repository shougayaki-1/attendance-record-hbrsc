const CACHE_NAME = 'attendance-cache-v1';
const OFFLINE_URL = '/offline';

// 事前にキャッシュしておく静的ファイル
const STATIC_ASSETS = [
    '/offline',
    '/manifest.json',
    '/icon-192x192.png',
    '/icon-512x512.png',
    // Next.jsのビルド済みアセットなどは動的にキャッシュされるためここには最低限を記述
];

// 1. インストール時
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(STATIC_ASSETS);
        })
    );
    self.skipWaiting();
});

// 2. アクティブ時（古いキャッシュの削除）
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// 3. フェッチ時（ネットワーク優先 -> 失敗したらキャッシュ）
self.addEventListener('fetch', (event) => {
    // GETリクエスト以外（POSTなど）はキャッシュしない
    if (event.request.method !== 'GET') return;

    // chrome-extension等のスキームは無視
    const url = new URL(event.request.url);
    if (url.protocol === 'chrome-extension:') return;

    event.respondWith(
        (async () => {
            try {
                // A. まずネットワークへリクエスト
                const networkResponse = await fetch(event.request);

                // 成功したら、そのレスポンスをキャッシュに保存（次回オフライン用）
                // ただし、外部ドメインや不完全なレスポンスは除外などの判定も可能だが、
                // ここではシンプルに正常レスポンス(200)ならキャッシュする
                if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseToCache);
                    });
                }

                return networkResponse;
            } catch (error) {
                // B. オフラインの場合、キャッシュを探す
                const cachedResponse = await caches.match(event.request);
                if (cachedResponse) {
                    return cachedResponse;
                }

                // C. キャッシュもなければ、HTMLリクエストならオフライン専用ページを表示
                if (event.request.headers.get('accept').includes('text/html')) {
                    return caches.match(OFFLINE_URL);
                }
            }
        })()
    );
});

// --- Push Notification ---

self.addEventListener('push', function (event) {
    if (!(self.Notification && self.Notification.permission === 'granted')) {
        return;
    }

    const data = event.data?.json() ?? {};
    const title = data.title || 'Attendance Record';
    const message = data.body || '新しいお知らせがあります';
    const icon = '/icon-192x192.png';
    const badge = '/icon-192x192.png'; // Androidステータスバー用（適宜変更）

    const options = {
        body: message,
        icon: icon,
        badge: badge,
        data: {
            url: data.url || '/'
        }
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
            const url = event.notification.data.url;

            // すでに開いているタブがあればフォーカス
            for (const client of clientList) {
                if (client.url === url && 'focus' in client) {
                    return client.focus();
                }
            }
            // なければ新しいウィンドウで開く
            if (clients.openWindow) {
                return clients.openWindow(url);
            }
        })
    );
});