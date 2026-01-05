```markdown
---
source_hash: 0d97b45d383402d774e410de1f7d5fe5
---

# event-actions.ts の解説

## 1. 概要
このファイルは、イベントの作成、更新、削除、および繰り返しのイベント生成といった、アプリケーションにおけるイベント関連のサーバーサイドアクションを定義します。チームメンバーへの通知やメール送信機能も統合されています。

## 2. 設計意図と役割
このファイルは、Next.js App Router のサーバーアクションとして機能し、フロントエンドからのイベント操作リクエストを安全かつ効率的に処理することを目的としています。Supabase をバックエンドデータストアとして利用し、認証、認可、データ永続化を行います。また、`zod` によるスキーマバリデーション、`date-fns` による日付操作、カスタムロジック（`grade-logic`）との連携により、堅牢なイベント管理機能を実現しています。プッシュ通知やメール送信（GAS連携）といった非同期処理も担い、ユーザーへの情報伝達を自動化します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Start] --> B{User Authentication};
    B -- Authenticated --> C{Role Check (Manager)};
    C -- Authorized --> D[Create/Update/Delete Event Logic];
    D --> E{Data Validation (zod)};
    E -- Valid --> F[Supabase Database Operation];
    F -- Success --> G[Revalidate Cache];
    G --> H[Notification & Email Logic];
    H --> I[End];
    E -- Invalid --> J[Return Field Errors];
    J --> I;
    C -- Unauthorized --> K[Return Unauthorized Error];
    K --> I;
    B -- Unauthenticated --> L[Return Unauthorized Error];
    L --> I;

    subgraph Notification & Email Logic
        H1[Push Notification] --> H2{Check Scheduled Date};
        H2 -- Past/Now --> H3[Get Target Emails];
        H3 --> H4[Check GAS Email Enabled];
        H4 -- Enabled --> H5[Generate Attendance Token];
        H5 --> H6[Create Mail Message];
        H6 --> H7[Send to GAS];
        H4 -- Disabled --> H8[Skip Email];
        H7 --> H8;
        H3 --> H8;
    end
```

## 4. 主要な関数・コンポーネント

-   **`createAdminClient()`**: Supabase のサービスロールキーを使用して、管理者権限を持つクライアントインスタンスを作成します。認証不要でバックエンド操作を行うために使用されます。
-   **`formatJst(isoString: string, formatStr: string)`**: ISO 文字列の日付を JST タイムゾーンに変換し、指定されたフォーマットで整形します。
-   **`createEvent(formData: FormData)`**:
    *   **役割**: 新しいイベントを作成します。
    *   **入力**: `FormData` オブジェクト。`teamId`, `title`, `eventType`, `location`, `locationUrl`, `description`, `startAt`, `endAt`, `scheduledAt`, `targetGroupIds`, `gradeOffsets`, `targetGradYears` などを含みます。
    *   **出力**: `ActionResponse` オブジェクト。成功時は `success: true` と `id`、失敗時は `error` または `fieldErrors` を返します。
    *   **処理**: ユーザー認証、マネージャー権限チェック、イベントデータのバリデーション、Supabase へのイベント挿入、プッシュ通知送信、トークン生成とメール送信（GAS連携）を行います。
-   **`createRecurringEvents(formData: FormData)`**:
    *   **役割**: 指定された条件に基づいて、複数の繰り返しイベントを一度に作成します。
    *   **入力**: `FormData` オブジェクト。`teamId`, `title`, `eventType`, `location`, `repeatStartDate`, `repeatEndDate`, `repeatDays`, `anchorDate`, `anchorEndDate`, `targetGroupIds`, `gradeOffsets`/`targetGradYears` などを含みます。
    *   **出力**: `ActionResponse` オブジェクト。成功時は `success: true` と `count`、失敗時は `error` または `fieldErrors` を返します。
    *   **処理**: 基本的な入力バリデーション、チーム情報の取得、開始日・終了日・曜日・学年・グループに基づいたイベント生成ロジック、Supabase への一括挿入、プッシュ通知送信、メール送信（GAS連携）を行います。
-   **`updateEvent(formData: FormData)`**:
    *   **役割**: 既存のイベント情報を更新します。
    *   **入力**: `FormData` オブジェクト。`id` と更新されるイベント情報を含みます。
    *   **出力**: `ActionResponse` オブジェクト。成功時は `success: true`、失敗時は `error` または `fieldErrors` を返します。
    *   **処理**: ユーザー認証、イベント取得、マネージャー権限チェック、更新データのバリデーション、Supabase へのイベント更新、変更があった場合のプッシュ通知送信を行います。
-   **`deleteEvent(eventId: string)`**:
    *   **役割**: 指定されたイベントを削除します。
    *   **入力**: `eventId` (string)。
    *   **出力**: `ActionResponse` オブジェクト。成功時は `success: true`、失敗時は `error` を返します。
    *   **処理**: ユーザー認証、イベント取得、マネージャー権限チェック、関連する `attendances` および `attendance_tokens` の削除、Supabase からのイベント削除を行います。
-   **`toggleVerification(attendanceId: string, currentStatus: boolean)`**:
    *   **役割**: 出欠記録の検証ステータスを切り替えます。
    *   **入力**: `attendanceId` (string), `currentStatus` (boolean)。
    *   **出力**: なし (Promise)。
    *   **処理**: ユーザー認証、Supabase の `attendances` テーブルの `is_verified` フィールドを更新し、イベントページを再検証します。
-   **`sendAttendanceReminder(eventId: string)`**:
    *   **役割**: イベントへの出欠回答がまだ行われていないメンバー（とその保護者）にリマインダーを送信します。
    *   **入力**: `eventId` (string)。
    *   **出力**: `ActionResponse` オブジェクト。成功時は `success: true`、失敗時は `error` を返します。
    *   **処理**: ユーザー認証、イベント情報取得、マネージャー権限チェック、未回答メンバーの特定、Web Push 通知の送信を行います。

## 5. データモデル・依存関係
-   **利用している Supabase テーブル**:
    -   `events`: イベント情報
    -   `teams`: チーム情報（fiscal_year_start_month, fiscal_year_start_day, name）
    -   `members`: チームメンバー情報（graduation_year, status, group_members）
    -   `group_members`: メンバーとグループの関連
    -   `attendance_tokens`: イベント出席確認用のトークン
    -   `attendances`: イベントへの出欠記録
    -   `family_users`: 家族IDとユーザーIDのマッピング
    -   `push_subscriptions`: Web Push 通知の購読情報
-   **インポートしている主要ライブラリ**:
    -   `@supabase/supabase-js`: Supabase クライアント
    -   `next/cache`: キャッシュ再検証 (`revalidatePath`)
    -   `@lib/grade-logic`: 学年計算ロジック
    -   `@lib/schemas`: `zod` スキーマ定義 (`eventSchema`)
    -   `@lib/push-notification`: プッシュ通知送信
    -   `date-fns`: 日付操作 (`format`, `isBefore`)
    -   `zod`: スキーマバリデーション
    -   `@lib/auth-check`: 権限チェック (`requireManagerRole`)
    -   `@lib/mail-utils`: メール関連ユーティリティ (`getTargetEmails`, `isGasEmailEnabled`)
    -   `@actions/gas-actions`: Google Apps Script (GAS) 経由でのメール送信 (`sendToGas`)
    -   `web-push`: Web Push 通知ライブラリ
-   **依存している環境変数**:
    -   `NEXT_PUBLIC_SUPABASE_URL`: Supabase プロジェクト URL
    -   `SUPABASE_SERVICE_ROLE_KEY`: Supabase サービスロールキー (サーバーサイド専用)
    -   `NEXT_PUBLIC_BASE_URL`: アプリケーションのベース URL (メールリンク用)
    -   `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: Web Push VAPID 公開キー
    -   `VAPID_PRIVATE_KEY`: Web Push VAPID 秘密鍵

## 6. セキュリティ・パフォーマンス上の注意点
-   **認証・認可**: 全てのサーバーアクションは、`createClient` による認証済みユーザーの存在を確認し、`requireManagerRole` によるチームマネージャー権限のチェックを行っています。これにより、不正な操作を防ぎます。
-   **入力バリデーション**: `zod` を使用して、フォームからの入力データを厳格にバリデーションしています。これにより、不正なデータや型違いのデータがデータベースに挿入されるのを防ぎます。
-   **データ漏洩防止**: Supabase のサービスロールキーは、サーバーサイドでのみ利用されるべきであり、クライアントサイドに露出しないように `createAdminClient` 関数内で管理されています。
-   **キャッシュ管理**: `revalidatePath` を使用して、イベント作成・更新・削除後に該当するパスのキャッシュを無効化し、最新のデータを表示するようにしています。
-   **非同期処理**: メール送信 (`sendToGas`) やプッシュ通知 (`sendNotificationToTeam`) といったI/Oバウンドな処理は、イベント作成・更新処理とは独立して非同期で行われています。これにより、ユーザーへの応答時間を短縮しています。GAS 経由でのメール送信やトークン生成は、GAS が有効な場合のみ実行されるように制御されています。
-   **レートリミッタ**: 大量のメール送信など、外部サービスへの過負荷を防ぐために、必要に応じてレートリミッタの実装を検討すべきです。
-   **エラーハンドリング**: 各 Supabase 操作や外部サービス連携において、`try...catch` ブロックやエラーオブジェクトのチェックを適切に行い、エラー発生時にはユーザーに分かりやすいメッセージを返すようにしています。
```