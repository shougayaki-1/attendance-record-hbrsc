```markdown
---
source_hash: 48c0cc5b2cd01eda0967bb7549d2b2f5
---

# src/actions/family-actions.ts の解説

## 1. 概要
このファイルは、ユーザーが家族グループを管理するためのサーバーアクション群を提供します。家族への招待、参加、メンバーの管理、出席状況の更新など、家族に関連するバックエンド処理を担います。

## 2. 設計意図と役割
本ファイルは、Next.jsのサーバーアクションとして、クライアントサイドからのリクエストを受け取り、Supabaseとの連携を通じて家族グループのデータ操作を実行します。認証、バリデーション、データベース操作、キャッシュの無効化を統合的に管理し、バックエンドロジックをシンプルに保つことを目的としています。`"use server"` ディレクティブにより、これらの関数はサーバーサイドでのみ実行され、APIルートを別途作成する手間を省いています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Client Request] --> B(Server Action Execution);

    B --> C{Authentication Check};
    C -- Authenticated --> D{Authorization Check};
    C -- Not Authenticated --> E[Return Error: Unauthorized];

    D -- Authorized --> F{Input Validation};
    D -- Not Authorized --> G[Return Error: Forbidden];

    F -- Valid --> H{Database Operations (Supabase)};
    F -- Invalid --> I[Return Error: Validation Failed];

    H --> J{Cache Revalidation};
    H --> K[Return Success/Error];

    J --> K;

    %% Specific Flows
    subgraph Claim Member
        B -- claimMemberAction --> Supabase_Auth;
        Supabase_Auth --> EnsureFamilyExists;
        EnsureFamilyExists --> Supabase_RPC[RPC: claim_member];
        Supabase_RPC --> RevalidatePath;
        RevalidatePath --> ReturnSuccess;
    end

    subgraph Update Attendance
        B -- updateAttendance --> Supabase_Auth;
        Supabase_Auth --> MemberQuery[DB Query: members];
        MemberQuery --> PermissionCheck[Authorization: Family/Team Role];
        PermissionCheck --> CreateAdminClient;
        CreateAdminClient --> UpsertAttendance[DB Upsert: attendances];
        UpsertAttendance --> RevalidatePath;
        RevalidatePath --> ReturnVoid;
    end

    subgraph Join Family
        B -- joinFamily --> Supabase_Auth;
        Supabase_Auth --> RedirectLogin[Redirect: /login];
        RedirectLogin --> CreateAdminClient;
        CreateAdminClient --> InviteQuery[DB Query: family_invitations];
        InviteQuery --> CurrentMembershipQuery[DB Query: family_users];
        CurrentMembershipQuery --> MigrationLogic[Data Migration/Cleanup];
        MigrationLogic --> UpsertFamilyUser[DB Upsert: family_users];
        UpsertFamilyUser --> UpdateInvitation[DB Update: family_invitations];
        UpdateInvitation --> RevalidatePath;
        RevalidatePath --> ReturnSuccess;
    end
```

## 4. 主要な関数・コンポーネント

-   **`createAdminClient()`**: SupabaseのService Role Keyを使用して、より広範な権限を持つSupabaseクライアントを作成します。これは、ユーザー認証の範囲外でデータベース操作を行う必要がある場合に使用されます。
    -   **入力**: なし
    -   **出力**: `TypedSupabaseClient` (Service Role権限)
    -   **環境変数**: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

-   **`ensureFamilyExists(supabase, userId)`**: 指定されたユーザーIDに対応する家族グループが存在しない場合、新たに作成し、`family_users`テーブルに紐づけを行います。
    -   **入力**: `supabase`: `TypedSupabaseClient`, `userId`: `string`
    -   **出力**: `{ familyId: string, created: boolean }`
    -   **依存**: Supabaseテーブル `families`, `family_users`

-   **`claimMemberAction(formData)`**: ユーザーが家族メンバーとして「クレーム」する（招待コードと誕生月を用いて紐づく）ためのサーバーアクション。
    -   **入力**: `formData`: `FormData` (code, birthMonth)
    -   **出力**: `Promise<ActionResponse>` (success, error, fieldErrors, message)
    -   **バリデーション**: `claimSchema` (zod)
    -   **依存**: Supabase RPC `claim_member`

-   **`updateAttendance(eventId, memberId, status, note?)`**: 特定のイベントに対するメンバーの出欠状況を更新します。保護者またはコーチ権限を持つユーザーのみ実行可能です。
    -   **入力**: `eventId`: `string`, `memberId`: `string`, `status`: `string` (ATTENDANCE_STATUSのいずれか), `note?`: `string | undefined`
    -   **出力**: `Promise<void>` (エラー発生時は例外をスロー)
    -   **認証/認可**: `requireCoachRole` を利用した権限チェック
    -   **依存**: Supabaseテーブル `members`, `family_users`, `attendances`

-   **`createInviteLink(familyId)`**: 指定された家族グループへの招待リンク（トークン）を生成し、データベースに保存します。
    -   **入力**: `familyId`: `string`
    -   **出力**: `Promise<string>` (生成されたトークン)
    -   **依存**: Supabaseテーブル `family_invitations`

-   **`joinFamily(token)`**: 招待リンクのトークンを使用して、ユーザーを家族グループに参加させます。既存の家族グループからのメンバー移行や、重複参加の防止ロジックが含まれます。
    -   **入力**: `token`: `string`
    -   **出力**: `Promise<{ success: boolean, message?: string }>`
    -   **依存**: Supabaseテーブル `family_invitations`, `family_users`, `members`, `families`

-   **`updateFamilyNameAction(formData)`**: 家族グループの名前を更新します。
    -   **入力**: `formData`: `FormData` (familyId, name)
    -   **出力**: `Promise<ActionResponse>`
    -   **バリデーション**: `familyNameSchema` (zod)
    -   **依存**: Supabaseテーブル `families`

-   **`deleteFamilyAction(familyId)`**: 家族グループを削除します。実行者は家族のオーナーである必要があります。
    -   **入力**: `familyId`: `string`
    -   **出力**: `Promise<ActionResponse>`
    -   **認証/認可**: オーナー権限チェック
    -   **依存**: Supabaseテーブル `families`

-   **`createFamilyAction()`**: ログイン中のユーザーのために新しい家族グループを作成します。`ensureFamilyExists` を利用します。
    -   **入力**: なし
    -   **出力**: `Promise<void>`

-   **`unlinkMemberAction(memberId)`**: メンバーを家族グループから切り離し、新しいクレームコードを生成します。家族のメンバー（またはオーナー）のみ実行可能です。
    -   **入力**: `memberId`: `string`
    -   **出力**: `Promise<ActionResponse>`
    -   **依存**: Supabaseテーブル `members`, `family_users`

-   **`leaveFamilyAction()`**: ログイン中のユーザーを現在の家族グループから脱退させます。家族のオーナーは脱退できません。脱退後、必要に応じて新しい家族グループが作成されます。
    -   **入力**: なし
    -   **出力**: `Promise<ActionResponse>`
    -   **依存**: Supabaseテーブル `family_users`, `families`

-   **`removeFamilyMemberAction(targetUserId)`**: 家族のオーナーが、他のメンバーを家族グループから強制的に削除します。削除されたユーザーのために新しい家族グループが作成されます。
    -   **入力**: `targetUserId`: `string`
    -   **出力**: `Promise<ActionResponse>`
    -   **認証/認可**: オーナー権限チェック
    -   **依存**: Supabaseテーブル `family_users`, `families`

## 5. データモデル・依存関係

-   **Supabaseテーブル**:
    -   `families`: 家族グループの基本情報。`id`, `name`, `owner_id` など。
    -   `family_users`: ユーザーと家族グループの紐付け。`family_id`, `user_id`。
    -   `members`: 家族に所属する個々のメンバー。`id`, `family_id`, `team_id`, `claim_code` など。
    -   `family_invitations`: 家族招待リンクの情報。`id`, `family_id`, `token`, `expires_at`, `used_at`。
    -   `attendances`: イベントへの出席記録。`event_id`, `member_id`, `status`, `note` など。
    -   `Database['public']['Enums']['attendance_status']`: 出席状況のenum型。

-   **インポートしている主要ライブラリ**:
    -   `@supabase/supabase-js`: Supabaseとのインタラクション用。
    -   `next/cache` (`revalidatePath`): Next.jsのデータキャッシュ無効化。
    -   `next/navigation` (`redirect`): ナビゲーション制御。
    -   `zod`: 入力データのスキーマバリデーション。
    -   `@/utils/supabase/server` (`createClient`, `TypedSupabaseClient`): サーバーサイドSupabaseクライアント。
    -   `@/lib/auth-check` (`requireCoachRole`): コーチ権限チェックヘルパー。
    -   `@/lib/constants` (`ATTENDANCE_STATUS`): 定数定義。
    -   `@/types/supabase` (`Database`): Supabaseスキーマ型定義。

-   **依存している環境変数**:
    -   `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL（クライアントサイドからも参照）。
    -   `SUPABASE_SERVICE_ROLE_KEY`: SupabaseのService Role Key（サーバーサイド専用）。

## 6. セキュリティ・パフォーマンス上の注意点

-   **認証と認可**: 全てのサーバーアクションは、まずユーザーが認証されているかを確認します (`supabase.auth.getUser()`)。その後、`requireCoachRole` や、DBレベルでの `owner_id` チェックなど、各アクションに応じた認可チェックが行われています。
-   **入力バリデーション**: `zod` を使用して、クライアントから送信される全ての入力データに対して厳密なバリデーションが行われています。これにより、不正なデータや予期せぬ入力による脆弱性を防ぎます。
-   **Service Role Keyの利用**: `createAdminClient()` では、`SUPABASE_SERVICE_ROLE_KEY` を使用してSupabaseクライアントを作成しています。このキーは非常に強力な権限を持つため、環境変数として安全に管理し、サーバーサイドでのみ使用することが極めて重要です。
-   **データ整合性**: `joinFamily` や `removeFamilyMemberAction` など、複数のテーブルにまたがる複雑な操作では、データの一貫性を保つために、SupabaseのRPCやトランザクション（明示的なトランザクションはコードにないが、単一のDB操作がアトミックであることを期待）が利用されています。
-   **キャッシュ戦略**: `revalidatePath('/')` および `revalidatePath('/family/settings')` などの呼び出しにより、データ更新後にNext.jsのデータキャッシュを無効化しています。これにより、クライアントは常に最新のデータを取得できます。
-   **レート制限**: `claim_member` RPC内での試行回数上限に関するエラーハンドリング (`error.message.includes("上限")`) が見られます。これは、ブルートフォース攻撃などに対する基本的な対策として機能します。
-   **秘匿性の高い情報**: `SUPABASE_SERVICE_ROLE_KEY` のような機密情報は、`.env.local` などの環境変数ファイルに記述し、Gitリポジトリにコミットしないように注意が必要です。`NEXT_PUBLIC_` プレフィックスが付いた環境変数はクライアントサイドにも公開されるため、機密性のないもののみに限定されます。
```