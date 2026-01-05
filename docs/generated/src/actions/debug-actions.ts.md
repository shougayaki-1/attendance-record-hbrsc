---
source_hash: add58f30bbb28b4d3d0702a82989f658
---

# debug-actions.ts の解説

## 1. 概要
このファイルは、開発者向けのデバッグ機能を提供します。具体的には、ユーザー自身にテスト通知を送信する機能と、ユーザーのプッシュ通知購読情報をリセットする機能が含まれています。

## 2. 設計意図と役割
このファイルは、Webプッシュ通知機能の実装におけるデバッグとテストを容易にするために存在します。
- **`sendTestNotification`**: ユーザーがプッシュ通知設定を正しく行えているかを確認するための機能です。ログイン中のユーザー自身の登録済みデバイスにテスト通知を送信し、成功/失敗を返します。
- **`resetMySubscriptions`**: ユーザーがプッシュ通知設定を初期状態に戻したい場合に、自身の購読情報をデータベースから削除するための機能です。

使用している技術スタックは以下の通りです。
- **Next.js Server Actions**: サーバーサイドで実行されるアクションとして実装されており、クライアントサイドからの呼び出しが可能です。
- **Supabase**: 認証、データベース（`push_subscriptions`テーブル）、およびクライアント・サービスロールキーによるアクセスに使用されます。
- **Web Push**: Webプッシュ通知の送信に使用されます。
- **`@supabase/supabase-js`**: Supabaseクライアントライブラリです。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[クライアントからの呼び出し] --> B{sendTestNotification};
    B --> C[Supabaseクライアント作成];
    C --> D[認証ユーザー取得];
    D -- ユーザー不在 --> E[エラー応答];
    D -- ユーザー存在 --> F[Supabase Adminクライアント作成];
    F --> G[ユーザーIDに紐づくプッシュ購読情報を取得];
    G -- 購読情報なし --> H[エラー応答];
    G -- 購読情報あり --> I[VAPID設定];
    I --> J[テスト通知ペイロード作成];
    J --> K[購読情報ごとに通知送信実行 (Promise.allSettled)];
    K -- 個別送信試行 --> L{webpush.sendNotification};
    L -- 送信成功 --> M[結果: fulfilled];
    L -- 送信失敗 --> N{エラーハンドリング};
    N -- エラーコード410/404 --> O[無効な購読情報を削除];
    N -- その他のエラー --> P[エラーを再スロー];
    M --> Q{結果集計 (successCount, failCount)};
    P --> Q;
    Q -- successCount=0 --> R[エラー応答];
    Q -- successCount>0 --> S[成功応答];

    T[クライアントからの呼び出し] --> U{resetMySubscriptions};
    U --> V[Supabaseクライアント作成];
    V --> W[認証ユーザー取得];
    W -- ユーザー不在 --> X[処理終了];
    W -- ユーザー存在 --> Y[Supabase Adminクライアント作成];
    Y --> Z[ユーザーIDに紐づくプッシュ購読情報を全削除];
    Z --> AA[成功応答];
```

## 4. 主要な関数・コンポーネント
- **`createAdminClient()`**:
    - **役割**: Supabaseのサービスロールキーを使用して、制限なしにデータベースにアクセスできるAdminクライアントを作成します。
    - **入出力**:
        - **入力**: なし
        - **出力**: `SupabaseClient<Database>` (Admin権限を持つSupabaseクライアント)
- **`sendTestNotification()`**:
    - **役割**: ログイン中のユーザーに対して、登録されているすべてのデバイスにテストプッシュ通知を送信します。
    - **入出力**:
        - **入力**: なし
        - **出力**: `Promise<{ success: boolean; message?: string; error?: string }>`
            - 成功時: `{ success: true, message: string }`
            - エラー時: `{ error: string }`
- **`resetMySubscriptions()`**:
    - **役割**: ログイン中のユーザーの`push_subscriptions`テーブルから、そのユーザーに関連するすべてのレコードを削除します。
    - **入出力**:
        - **入力**: なし
        - **出力**: `Promise<{ success: true } | void>`
            - 成功時: `{ success: true }`
            - ログインしていない場合: `undefined`

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `push_subscriptions`: Webプッシュ通知の購読情報（`endpoint`, `p256dh`, `auth_key`, `user_id`など）を格納しています。
- **インポートしている主要ライブラリ**:
    - `@supabase/supabase-js`: Supabaseクライアントライブラリ
    - `web-push`: Webプッシュ通知の送信ライブラリ
- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL（クライアント側で利用）
    - `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（サーバーサイドのAdminアクセス用）
    - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: Web PushのVAPID公開鍵
    - `VAPID_PRIVATE_KEY`: Web PushのVAPID秘密鍵

## 6. セキュリティ・パフォーマンス上の注意点
- **サービスロールキーの利用**: `createAdminClient`関数では、Supabaseのサービスロールキーを使用しています。これは強力な権限を持つため、このキーへのアクセスは厳密に管理し、サーバーサイドでのみ使用してください。
- **無効な購読情報の削除**: `sendTestNotification`内では、送信エラー（ステータスコード410または404）が発生した場合、該当する無効な購読情報をデータベースから削除しています。これは、通知送信のパフォーマンスを維持し、無駄なリクエストを防ぐために重要です。
- **エラーハンドリング**: `Promise.allSettled`を使用し、個々の通知送信エラーが全体のエラーとして扱われないようにしています。これにより、一部のデバイスへの送信に失敗しても、他のデバイスへの送信は継続されます。
- **認証**: `sendTestNotification`および`resetMySubscriptions`は、`createClient()`を使用して認証されたユーザーのコンテキストで実行されることを前提としています。ユーザーがログインしていない場合は、処理が中断されるか、エラーが返されます。
- **ペイロードの検証**: 現在、通知ペイロードは`JSON.stringify`で直接作成されています。より複雑な通知や、ユーザー入力に基づいた通知を送信する場合は、ペイロードのバリデーションを検討してください。