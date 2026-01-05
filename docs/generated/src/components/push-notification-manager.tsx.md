```markdown
---
source_hash: 77ea519ca47dc716abae2bb907ef22d7
---

# push-notification-manager.tsx の解説

## 1. 概要
このコンポーネントは、Web Push Notification の購読・解除・テスト送信を管理します。ユーザーが通知を受け取るための設定を簡単に行えるようにし、通知の有効・無効状態を表示します。

## 2. 設計意図と役割
Web Push Notification は、ブラウザやOSのService Workerを利用して、バックグラウンドでも通知を送信する仕組みです。このコンポーネントは、以下の役割を担います。

*   **ユーザー体験の向上**: アプリケーションからの重要な情報をリアルタイムでユーザーに届け、エンゲージメントを高めます。
*   **技術スタックの活用**:
    *   **Next.js App Router (`"use client"`)**: クライアントサイドでのインタラクティブなUIを実現します。
    *   **Supabase**: 通知購読情報をデータベースに保存・管理し、ユーザー認証と連携させます。
    *   **Sonner**: 通知（トーストメッセージ）をユーザーに分かりやすく表示します。
    *   **Lucide Icons**: UI要素に視覚的な情報（ベル、ローディング、オフ、リフレッシュ、送信アイコン）を提供します。
    *   **VAPID**: Web Push Notification のための公開鍵/秘密鍵ペアを生成し、サーバーとクライアント間での安全な通信を可能にします。`NEXT_PUBLIC_VAPID_PUBLIC_KEY` 環境変数で公開鍵を渡します。
*   **機能性**:
    *   通知機能のサポート状況確認
    *   通知の購読（許可申請、Service Worker 登録、Subscription 情報の保存）
    *   購読状態の表示
    *   テスト通知の送信
    *   通知設定のリセット・再登録機能
*   **柔軟性**: `hideIfSubscribed` プロパティにより、購読済みの場合にコンポーネントを非表示にするかどうかの制御が可能です。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[コンポーネント初期化] --> B{Service Worker/Notification API サポート?};
    B -- Yes --> C[購読状態確認];
    B -- No --> D[通知未対応表示];
    C --> E{Loading?};
    E -- Yes --> F[ローディング表示];
    E -- No --> G{購読済み?};
    G -- Yes --> H{hideIfSubscribed?};
    H -- Yes --> I[null (非表示)];
    H -- No --> J[購読済みUI表示];
    G -- No --> K[購読前UI表示];

    J --> L[テスト送信ボタン];
    J --> M[リセットボタン];
    L --> N[handleTest実行];
    M --> O[handleReset実行];
    N --> P[sendTestNotification API];
    O --> Q[resetMySubscriptions API];
    O --> R[Service Worker Unsubscribe];
    O --> S[Service Worker Update];

    K --> T[有効にするボタン];
    T --> U[subscribe実行];
    U --> V[Notification.requestPermission];
    V --> W{Permission Granted?};
    W -- No --> X[エラー通知];
    W -- Yes --> Y[Service Worker Ready];
    Y --> Z[PushManager Subscribe];
    Z --> AA[DBへSubscription保存];
    AA --> AB[購読済み状態更新];
    AB --> J;
```

## 4. 主要な関数・コンポーネント

*   **`PushNotificationManager` (React Component)**:
    *   **役割**: プッシュ通知のUI表示とインタラクションの制御を行います。`hideIfSubscribed`, `className` プロパティを受け取ります。
    *   **内部状態**: `isSubscribed`, `loading`, `isSupported`, `isTesting`
    *   **主要メソッド**:
        *   `useEffect`: コンポーネントマウント時にService WorkerとNotification APIのサポート状況を確認し、初期購読状態を取得します。
        *   `checkSubscription`: 現在のプッシュ通知購読状態を取得し、`isSubscribed` ステートを更新します。
        *   `subscribe`:
            *   ユーザーに通知許可を求めます。
            *   許可が得られた場合、Service Worker の `pushManager` を使用して購読を登録します。
            *   既存の購読があれば解除します。
            *   購読情報を Supabase の `push_subscriptions` テーブルに保存します。
            *   `isSubscribed` ステートを `true` に更新します。
        *   `handleReset`:
            *   ユーザーに確認を求めた後、サーバー側の購読情報を削除 (`resetMySubscriptions`) します。
            *   ブラウザのService Workerにおける購読を解除します。
            *   Service Worker を更新します。
            *   `isSubscribed` ステートを `false` に更新します。
        *   `handleTest`:
            *   `sendTestNotification` アクションを呼び出し、テスト通知を送信します。
            *   結果に応じてトーストメッセージを表示します。

*   **`createClient()`**: Supabaseクライアントインスタンスを作成します。
*   **`Button`, `Bell`, `Loader2`, `BellOff`, `RefreshCw`, `Send`**: UIコンポーネントおよびアイコン。
*   **`toast`**: Sonnerライブラリによる通知表示。
*   **`cn`**: `clsx` のようなクラス名結合ユーティリティ。
*   **`sendTestNotification`, `resetMySubscriptions`**: `actions/debug-actions.ts` からインポートされるサーバーアクション。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   `push_subscriptions`: `user_id`, `endpoint`, `p256dh`, `auth_key` を格納します。
*   **インポートしている主要ライブラリ**:
    *   `react` (hooks: `useEffect`, `useState`)
    *   `@supabase/ssr` (or `@supabase/supabase-js`): `createClient`
    *   `@radix-ui/react-dialog` (implicit in `components/ui/button`)
    *   `sonner`
    *   `lucide-react`
    *   `@/lib/utils` (`cn` function)
*   **依存している環境変数**:
    *   `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: Web Push Notification のための公開鍵。Service Worker の購読登録時に使用されます。

## 6. セキュリティ・パフォーマンス上の注意点

*   **VAPIDキー**: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` はクライアントサイドに公開されるため、認証の目的には使用できません。あくまでPush Notificationの送信者識別と署名に使用されます。秘密鍵はサーバーサイドでのみ管理してください。
*   **ユーザー許可**: 通知の購読にはユーザーの明示的な許可 (`Notification.requestPermission()`) が必要です。許可が得られない場合、購読は完了しません。
*   **Service Worker の状態**: Service Worker はバックグラウンドで動作するため、その状態管理や更新には注意が必要です。`registration.update()` はService Workerの更新を促しますが、即時反映されない場合もあります。
*   **レートリミット**: サーバーアクション (`sendTestNotification`, `resetMySubscriptions`) には、予期せぬ高負荷を防ぐためのレートリミットを実装することが推奨されます。
*   **データ整合性**: `push_subscriptions` テーブルには、実際には有効な購読情報のみを格納するように、定期的なクリーンアップや検証メカニズムを検討してください。無効なエンドポイントへの送信はリソースの無駄になります。
*   **エラーハンドリング**: `try...catch` ブロックを適切に使用し、API通信エラーやブラウザAPIの失敗を捕捉して、ユーザーに分かりやすいフィードバックを提供することが重要です。
```