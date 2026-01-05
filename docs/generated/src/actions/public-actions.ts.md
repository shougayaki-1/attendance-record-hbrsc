```markdown
---
source_hash: f4a326b99ca168f6f9a9b031659477ad
---

# src/actions/public-actions.ts の解説

## 1. 概要
このファイルは、認証済みのユーザーがイベントへの出欠確認や、家族メンバーの連携を行うためのサーバーサイドアクションを提供します。Supabaseをバックエンドとして利用し、安全かつ効率的にデータ操作を行います。

## 2. 設計意図と役割
Webアプリケーションにおいて、ユーザーが安全に自身の情報（出欠状況）を更新したり、家族構成員をシステムに紐づけたりする機能は不可欠です。このファイルは、Next.jsのApp Routerにおける「Server Actions」という機能を用いて、APIエンドポイントを直接定義することなく、サーバーサイドロジックをJavaScript/TypeScriptコードとして実装しています。これにより、クライアントサイドから直接、安全にバックエンド処理を呼び出すことが可能になります。Supabaseをデータストアとして利用し、`@supabase/supabase-js` および `next/cache` の `revalidatePath` を活用して、データの整合性とキャッシュの更新を保証します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[クライアントからのリクエスト] --> B{Server Action呼び出し};

    subgraph updateAttendanceByToken
        B --> C{updateAttendanceByToken};
        C --> D[createAdminClient];
        D --> E[Supabase Admin Client];
        E --> F[attendance_tokens テーブルからトークン検索];
        F --> G{トークン有効か？};
        G -- No --> H[エラー: 無効なリンク];
        G -- Yes --> I[profiles テーブルからユーザーID取得];
        I --> J{メンバーとトークン所有者の関連性確認};
        J -- パターンA: メンバー自身 --> K[members テーブルからメンバー情報取得];
        K --> L[メールアドレス一致確認];
        J -- パターンB: 家族 --> M[members テーブルからメンバー情報取得];
        M --> N[family_users テーブルで家族ユーザー確認];
        J -- パターンC: 簡易 --> O[members テーブルでイベントメンバー確認];
        L -- Yes --> P[attendances テーブルへ出欠情報Upsert];
        N -- Yes --> P;
        O -- Yes --> P;
        P --> Q[revalidatePath: イベントパス再検証];
        Q --> R[処理完了];
    end

    subgraph linkMembersByAttendanceToken
        B --> S{linkMembersByAttendanceToken};
        S --> T[createClient: 通常 Client];
        T --> U[Supabase User Client];
        U --> V[認証ユーザー情報取得];
        V --> W{ユーザーログイン済みか？};
        W -- No --> X[エラー: ログインしてください];
        W -- Yes --> Y[createAdminClient];
        Y --> Z[Supabase Admin Client];
        Z --> AA[attendance_tokens テーブルからトークン検索];
        AA --> AB{トークン有効か？};
        AB -- No --> AC[エラー: 無効なリンク];
        AB -- Yes --> AD[トークンメールアドレスとユーザーメールアドレス比較];
        AD --> AE{メールアドレス一致か？};
        AE -- No --> AF[エラー: 専用リンク];
        AE -- Yes --> AG[family_users テーブルから家族ID取得 or 新規作成];
        AG --> AH[members テーブルから未連携メンバー検索 (メールアドレス一致)];
        AH --> AI{連携対象メンバー存在か？};
        AI -- No --> AJ[成功: 連携対象なし];
        AI -- Yes --> AK[members テーブルへ family_id 更新];
        AK --> AL[revalidatePath: トップページ再検証];
        AL --> AM[処理完了];
    end

    H --> R;
    X --> X;
    AC --> AC;
    AF --> AF;
    AJ --> AJ;
    AM --> AM;
```

## 4. 主要な関数・コンポーネント

-   **`createAdminClient()`**:
    *   **役割**: Supabaseのサービスロールキーを使用して、管理者権限を持つSupabaseクライアントを生成します。これにより、認証されていないリクエストでもデータベースへのフルアクセスが可能になります。
    *   **入出力**:
        *   入力: なし
        *   出力: `SupabaseClient<Database>` インスタンス (管理者権限)

-   **`updateAttendanceByToken(token: string, memberId: string, status: string, note?: string)`**:
    *   **役割**: 指定されたトークンを使用して、特定のメンバーのイベント出欠状況を更新します。トークンの有効性、および出欠情報を更新しようとしているユーザーの権限（トークン所有者、またはその家族）を確認します。
    *   **入出力**:
        *   入力:
            *   `token` (string): 出欠確認リンクに含まれるユニークなトークン。
            *   `memberId` (string): 出欠情報を更新するメンバーのID。
            *   `status` (string): 更新する出欠ステータス (例: "present", "absent", "pending")。
            *   `note` (string, optional): 出欠に関するメモ。
        *   出力: なし (成功時)、`Error` オブジェクト (失敗時)
        *   副作用: `attendances` テーブルの更新、`revalidatePath` によるキャッシュ無効化。

-   **`linkMembersByAttendanceToken(attendanceToken: string)`**:
    *   **役割**: ユーザーがログインしていることを確認し、提供された出欠確認トークンに紐づくメールアドレスとユーザーのメールアドレスを照合します。一致する場合、そのユーザーの家族IDを、メールアドレスが一致するが家族IDが未設定のメンバーに付与し、連携を行います。
    *   **入出力**:
        *   入力:
            *   `attendanceToken` (string): メンバー連携リンクに含まれるユニークなトークン。
        *   出力:
            *   成功時: `{ success: true, count: number, message?: string }`
            *   失敗時: `{ error: string }`
        *   副作用: `families` テーブル、`family_users` テーブル、`members` テーブルの更新、`revalidatePath` によるキャッシュ無効化。

## 5. データモデル・依存関係

### 利用しているSupabaseテーブル

*   `attendance_tokens`: 出欠確認やメンバー連携用のトークン情報。
    *   `token` (unique)
    *   `event_id`
    *   `email`
*   `profiles`: ユーザープロフィール情報。
    *   `id` (user.id と紐づく)
    *   `email`
*   `members`: イベント参加者や組織メンバーの情報。
    *   `id`
    *   `email`
    *   `family_id` (optional, `families` テーブルへのFK)
    *   `claim_code` (optional)
*   `family_users`: ユーザーと家族グループの紐付け。
    *   `user_id` (profiles.id へのFK)
    *   `family_id` (`families` テーブルへのFK)
*   `families`: 家族グループ情報。
    *   `id`
    *   `name`
    *   `owner_id` (profiles.id へのFK)
*   `attendances`: イベントへの出欠記録。
    *   `event_id`
    *   `member_id`
    *   `status`
    *   `note`
    *   `updated_at`

### インポートしている主要ライブラリ

*   `@supabase/supabase-js`: SupabaseのJavaScriptクライアントライブラリ。
*   `next/cache` (`revalidatePath`): Next.jsのキャッシュを無効化するための関数。
*   `@/utils/supabase/server`: アプリケーション固有のSupabaseサーバーサイドクライアント生成ユーティリティ。
*   `@/types/supabase`: Supabaseで生成された型定義。

### 依存している環境変数

*   `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
*   `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（サーバーサイドでのみ使用）。

## 6. セキュリティ・パフォーマンス上の注意点

*   **サービスロールキーの利用**: `createAdminClient` では `SUPABASE_SERVICE_ROLE_KEY` を使用しています。これは強力な権限を持つため、**クライアントサイドには絶対に露出させない**でください。Server Actions内で安全に利用されていることは確認済みです。
*   **トークン検証**: `updateAttendanceByToken` および `linkMembersByAttendanceToken` では、まず提供されたトークンが有効か、またそれに紐づくメールアドレスが期待されるものであるかを厳密に検証しています。これは、不正なアクセスを防ぐための重要なステップです。
*   **権限委譲の確認**: `updateAttendanceByToken` において、出欠情報を更新しようとしているメンバーが、トークン所有者の家族であるかどうかの確認ロジックが含まれています。これにより、家族アカウントで子供の出欠を管理できるような委譲された権限のチェックを行っています。
*   **キャッシュ管理**: `revalidatePath` を使用して、データの更新後に該当するページのキャッシュを無効化しています。これにより、ユーザーは常に最新の情報を閲覧できるようになります。
*   **メールアドレス比較**: `linkMembersByAttendanceToken` では、メールアドレスの比較に `trim().toLowerCase()` を使用し、空白や大文字小文字の違いによる誤判定を防いでいます。
*   **パフォーマンス**: Supabaseへのクエリは、必要最低限のデータのみを選択するように（例: `select("id")`）最適化されています。また、`upsert` の `onConflict` オプションや `select("...", { count: 'exact', head: true })` など、効率的なデータ操作を心がけています。
*   **エラーハンドリング**: 各関数は、予期せぬ状態（無効なトークン、ユーザー未ログイン、データ操作失敗など）に対して `throw new Error` またはオブジェクト形式のエラーレスポンスを返却することで、クライアント側での適切なエラーハンドリングを促しています。
```