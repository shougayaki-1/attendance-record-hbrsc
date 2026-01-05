source_hash: b27c994792ed1c3c56c95dce6f44f62b
---

# announcement-actions.ts の解説

## 1. 概要
このファイルは、アプリケーション内のお知らせ機能に関するサーバーアクションを定義します。お知らせの作成、更新、既読マーク、削除といった一連の操作を処理し、データベースとの連携や通知送信を行います。

## 2. 設計意図と役割
`next/server-actions` を利用することで、クライアントサイドからのリクエストを直接サーバーサイドで処理し、APIルートを別途作成する手間を省きます。これにより、フォームデータの処理、認証、認可、データベース操作、そしてプッシュ通知やメール通知といったバックグラウンド処理を、統一されたインターフェースで実現しています。Supabase をデータベースおよび認証基盤として利用し、Next.js のキャッシュ機構 (`revalidatePath`) を活用して、データの鮮度を保つ設計となっています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[クライアントからのリクエスト] --> B{サーバーアクション実行};
    B --> C{認証チェック};
    C -- 認証成功 --> D{権限チェック};
    C -- 認証失敗 --> E[エラーレスポンス];
    D -- 権限あり --> F{CRUD操作 (Supabase)};
    D -- 権限なし --> E;
    F -- 作成/更新 --> G{通知処理 (Push/Email)};
    F -- 作成/更新/削除 --> H{キャッシュ再検証};
    G --> H;
    H --> I[成功/エラーレスポンス];
    F --> I;

    subgraph CRUD操作 (Supabase)
        F1[createAnnouncement]
        F2[updateAnnouncement]
        F3[markAsRead]
        F4[deleteAnnouncement]
    end
    F --> F1 & F2 & F3 & F4;

    subgraph 通知処理 (Push/Email)
        G1[sendNotificationToTeam]
        G2[isGasEmailEnabled]
        G3[getTargetEmails]
        G4[sendNotificationMail]
    end
    G --> G1 & G2 & G3 & G4;

    subgraph キャッシュ再検証
        H1[revalidatePath]
    end
    H --> H1;

    style E fill:#f9f,stroke:#333,stroke-width:2px
    style I fill:#ccf,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント

- **`createAnnouncement(formData: FormData)`**:
    - **役割**: 新しいお知らせを作成します。フォームデータを受け取り、バリデーション、データベースへの挿入、そして必要に応じてプッシュ通知とメール通知を送信します。
    - **入力**: `FormData` オブジェクト（`teamId`, `title`, `content`, `importance`, `scheduledAt`, `targetGradYears`, `targetGroupIds` などを含む）。
    - **出力**: `ActionResponse` オブジェクト（成功、エラーメッセージ、フィールドエラー、生成されたお知らせIDを含む）。

- **`updateAnnouncement(formData: FormData)`**:
    - **役割**: 既存のお知らせを更新します。お知らせIDと更新内容を受け取り、データベースを更新し、タイトルの変更があった場合は通知を再送信します。
    - **入力**: `FormData` オブジェクト（`id`, `title`, `content`, `importance`, `scheduledAt` などを含む）。
    - **出力**: `ActionResponse` オブジェクト（成功、エラーメッセージを含む）。

- **`markAsRead(announcementId: string)`**:
    - **役割**: 特定のお知らせをユーザーが既読にしたことを記録します。ユーザーの権限を確認し、`announcement_reads` テーブルにレコードを挿入（または更新）します。
    - **入力**: `announcementId` (string)。
    - **出力**: なし (エラー時はコンソールログ)。

- **`deleteAnnouncement(id: string)`**:
    - **役割**: 特定のお知らせを削除します。関連する既読記録も削除します。
    - **入力**: `id` (string)。
    - **出力**: `ActionResponse` オブジェクト（成功、エラーメッセージを含む）。

- **`createAdminClient()`**:
    - **役割**: サービスロールキーを使用したSupabaseクライアントを生成します。これは、認証されたユーザーの権限に依存しない、バックエンドから直接データベースにアクセスするためのクライアントです。
    - **入力**: なし。
    - **出力**: `SupabaseClient` インスタンス。

- **`ActionResponse` (type)**:
    - **役割**: サーバーアクションの実行結果を示す型定義です。成功/失敗、エラーメッセージ、バリデーションエラーの詳細などを共通して返却するために使用されます。

## 5. データモデル・依存関係

- **利用しているSupabaseテーブル**:
    - `announcements`: お知らせの主テーブル。
    - `announcement_reads`: お知らせの既読記録。
    - `teams`: チーム情報。
    - `team_admins`: チーム管理者情報。
    - `family_users`: ユーザーとファミリーの関連情報。
    - `members`: チームとファミリーの関連情報。

- **インポートしている主要ライブラリ**:
    - `@supabase/supabase-js`: Supabaseクライアントライブラリ。
    - `next/cache`: `revalidatePath` によるキャッシュ操作。
    - `next/server`: `actions` ディレクティブ (`"use server"`)。
    - `@/lib/schemas`: `announcementSchema` によるバリデーションスキーマ。
    - `next/navigation`: (直接インポートはないが、`revalidatePath` が関連)
    - `@/lib/push-notification`: プッシュ通知送信モジュール。
    - `@/lib/auth-check`: 認証・認可チェックユーティリティ。
    - `@/types/supabase`: Supabaseの型定義。
    - `@/lib/mail-utils`: メール送信関連ユーティリティ（`getTargetEmails`, `isGasEmailEnabled`）。
    - `actions/gas-actions`: Google Apps Script 経由でのメール送信アクション。

- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    - `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（サーバーサイド専用）。
    - `NEXT_PUBLIC_BASE_URL`: アプリケーションのベースURL（メール本文のリンク用）。

## 6. セキュリティ・パフォーマンス上の注意点
- **認証と認可**:
    - 全てのサーバーアクションは、まず `createClient` を通じて認証されたユーザーの存在を確認します。
    - `requireManagerRole` 関数により、お知らせの作成、更新、削除はチームのマネージャー（または管理者）のみに制限されています。
    - `markAsRead` 関数では、お知らせへのアクセス権限（オーナー、管理者、またはファミリーユーザー）が詳細にチェックされています。
- **データバリデーション**:
    - `createAnnouncement` 関数では、`announcementSchema` を使用して、フォームから受け取ったデータが期待される形式と内容であることを検証しています。これにより、不正なデータがデータベースに登録されるのを防ぎます。
- **サービスロールキーの利用**:
    - `createAdminClient` 関数では、Supabase の `SUPABASE_SERVICE_ROLE_KEY` を使用しています。これは、クライアントサイドから直接アクセスすることは絶対に避け、サーバーサイドからのみ利用する必要があります。これにより、バックエンド処理でユーザーのRLS（Row Level Security）ポリシーをバイパスして、より広範なデータベース操作が可能になります。
- **パフォーマンス**:
    - `revalidatePath` は、キャッシュされたパスを無効化することで、最新のデータをクライアントに表示するための重要な機構です。しかし、頻繁な呼び出しはパフォーマンスに影響を与える可能性があるため、適切なパスの指定が重要です。
    - メール通知は非同期で送信 (`.catch` を使用) されており、お知らせ作成処理自体の完了をブロックしないよう配慮されています。
    - `announcement_reads` テーブルへの upsert 操作は、パフォーマンスを考慮して `onConflict` オプションが使用されています。