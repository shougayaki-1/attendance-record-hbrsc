source_hash: e71a1242c7a88dfb172c0991265b18ab
---

# src/app/teams/[id]/members/actions.ts の解説

## 1. 概要
このファイルは、チームメンバーとグループの管理に関するサーバーサイドの処理を担当します。メンバーの追加・更新・削除、グループの作成・更新・削除、およびこれらのデータ同期処理を行います。

## 2. 設計意図と役割
Next.jsのServer Actionsを利用し、クライアントサイドからのリクエストを安全に処理します。Supabaseをデータベースとして使用し、認証、認可、データ操作を行います。
- **認証・認可**: ユーザーの認証状態を確認し、管理者権限を持つユーザーのみが操作を実行できるようにします。
*   **データ管理**: メンバー、グループ、およびそれらの関連情報をSupabaseのテーブルに永続化します。
*   **データ同期**: メンバーの属性（役割、卒業年など）に基づいて、自動的にグループメンバーシップを更新します。
*   **スキーマバリデーション**: Zodライブラリを使用して、送信されたデータを検証し、不正な入力を防ぎます。
*   **キャッシュ制御**: `revalidatePath` を使用して、データ変更後にクライアントサイドのキャッシュを更新します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[クライアントリクエスト] --> B{Server Action};
    B --> C{認証・認可チェック};
    C -- OK --> D{データバリデーション (Zod)};
    C -- Fail --> E[エラーレスポンス];
    D -- OK --> F{Supabase操作};
    D -- Fail --> E;
    F --> G{キャッシュ更新 (revalidatePath)};
    G --> H[成功レスポンス];
    E --> I[クライアントへ返却];
    H --> I;

    subgraph Server Actions
        B(upsertGroup)
        B(deleteGroup)
        B(syncAllTeamMembersGroups)
        B(addMemberSimple)
        B(updateMember)
        B(deleteMember)
        B(unarchiveMember)
        B(updateUserRole)
        B(getArchivableMembers)
        B(bulkArchiveMembers)
        B(getMemberFamilyDetails)
    end

    subgraph Helper Functions
        F -- Calls --> J[createAdminClient]
        F -- Calls --> K[ensureDefaultGroups]
        F -- Calls --> L[syncMemberGroups]
        F -- Calls --> M[saveManualGroups]
        F -- Calls --> N[calculateGraduationYearFromDob]
        F -- Calls --> O[getCurrentFiscalYear]
        F -- Calls --> P[requireAdminRole]
    end
```

## 4. 主要な関数・コンポーネント

-   **`upsertGroup(formData: FormData)`**:
    *   役割: グループの作成または更新を行います。
    *   入力: `teamId`, `name`, `parentId`, `targetGradOffsets` を含む `FormData`。
    *   出力: `ActionResponse` (成功/失敗、エラーメッセージ、フィールドエラー)。
-   **`deleteGroup(id: string, teamId: string)`**:
    *   役割: 指定されたIDのグループを削除します。
    *   入力: グループID (`id`), チームID (`teamId`)。
    *   出力: `ActionResponse`。
-   **`ensureDefaultGroups(teamId: string)`**:
    *   役割: チームに「選手」と「スタッフ」というデフォルトグループが存在しない場合、それらを自動作成します。
    *   入力: チームID (`teamId`)。
    *   出力: なし (Promise)。
-   **`syncMemberGroups(teamId: string, memberId: string)`**:
    *   役割: メンバーの役割や卒業年、チームの会計年度設定に基づいて、メンバーのグループメンバーシップを自動同期します。
    *   入力: チームID (`teamId`), メンバーID (`memberId`)。
    *   出力: なし (Promise)。
-   **`syncAllTeamMembersGroups(teamId: string)`**:
    *   役割: チーム内の全メンバーのグループメンバーシップを同期します。管理者権限が必要です。
    *   入力: チームID (`teamId`)。
    *   出力: `ActionResponse`。
-   **`addMemberSimple(formData: FormData)`**:
    *   役割: 新しいメンバーをチームに追加します。招待状の作成も行います。管理者権限が必要です。
    *   入力: メンバー情報（`name`, `birthday`, `role`, `email` など）を含む `FormData`。
    *   出力: `ActionResponse`。
-   **`updateMember(formData: FormData)`**:
    *   役割: 既存のメンバー情報を更新します。管理者権限が必要です。
    *   入力: メンバーID (`id`) と更新情報を含む `FormData`。
    *   出力: `ActionResponse`。
-   **`deleteMember(memberId: string, teamId: string)`**:
    *   役割: メンバーを削除します。関連する招待状や出欠記録もクリーンアップします。管理者権限が必要です。
    *   入力: メンバーID (`memberId`), チームID (`teamId`)。
    *   出力: `ActionResponse`。
-   **`unarchiveMember(memberId: string, teamId: string)`**:
    *   役割: アーカイブされたメンバーをアクティブ状態に戻します。管理者権限が必要です。
    *   入力: メンバーID (`memberId`), チームID (`teamId`)。
    *   出力: `ActionResponse`。
-   **`updateUserRole(teamId: string, userId: string, newRole: string)`**:
    *   役割: 特定のユーザーのチーム内ロール（管理者権限）を更新します。管理者権限が必要です。
    *   入力: チームID (`teamId`), ユーザーID (`userId`), 新しいロール (`newRole`)。
    *   出力: `ActionResponse`。
-   **`getArchivableMembers(teamId: string)`**:
    *   役割: 卒業年が過ぎた（アーカイブ対象となる）アクティブメンバーのリストを取得します。管理者権限が必要です。
    *   入力: チームID (`teamId`)。
    *   出力: アーカイブ可能なメンバーリスト、またはエラー。
-   **`bulkArchiveMembers(teamId: string, memberIds: string[])`**:
    *   役割: 複数のメンバーを一括でアーカイブ状態に変更します。管理者権限が必要です。
    *   入力: チームID (`teamId`), アーカイブするメンバーIDの配列 (`memberIds`)。
    *   出力: `ActionResponse`。
-   **`getMemberFamilyDetails(teamId: string, targetId: string, type: 'member' | 'user')`**:
    *   役割: 指定されたメンバーまたはユーザーの家族情報（親、子）を取得します。
    *   入力: チームID (`teamId`), 対象ID (`targetId`), 対象タイプ (`type`: 'member' or 'user')。
    *   出力: `FamilyDetails` オブジェクト、または `null`。
-   **`createAdminClient()`**:
    *   役割: Supabaseのサービスロールキーを使用して、Row Level Security (RLS) をバイパスできるクライアントを作成します。
    *   入力: なし。
    *   出力: Supabaseクライアントインスタンス。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    *   `members`: チームメンバー情報。
    *   `groups`: チーム内のグループ情報。
    *   `group_members`: メンバーとグループの多対多関連。
    *   `teams`: チーム情報（会計年度設定など）。
    *   `team_admins`: チーム管理者のロール情報。
    *   `profiles`: ユーザープロファイル情報。
    *   `family_users`: ユーザーと家族IDの関連。
    *   `member_invitations`: メンバー招待情報。
    *   `attendances`: 出欠記録。

-   **インポートしている主要ライブラリ**:
    *   `@supabase/supabase-js`: Supabase SDK。
    *   `next/cache`: `revalidatePath` によるキャッシュ無効化。
    *   `next/server`: Server Actionsの基本機能。
    *   `zod`: スキーマバリデーション。

-   **依存している環境変数**:
    *   `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    *   `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（Server Actions内でのみ使用）。

## 6. セキュリティ・パフォーマンス上の注意点

*   **RLS (Row Level Security)**:
    *   `createAdminClient` 関数は、サービスロールキーを使用してRLSを回避しています。これは、バックエンド処理（例: `syncMemberGroups`, `addMemberSimple` など）で、ユーザーの権限に関わらず必要なデータ操作を行うために必要ですが、**クライアントサイドでは絶対に使用しないでください**。
    *   クライアントサイドからの操作（`createClient` を使用）では、SupabaseのRLSポリシーが適用されます。
*   **認証・認可**:
    *   ほとんどのServer Actionsは、まず`createClient().auth.getUser()`でユーザー認証を確認し、次に`requireAdminRole`関数で管理者権限をチェックします。これにより、権限のないユーザーによる不正な操作を防ぎます。
*   **データバリデーション**:
    *   Zodライブラリ (`memberSchema`, `groupSchema`) を使用して、クライアントから送信された`FormData`を厳密にバリデーションしています。これにより、不正なデータ型や欠落したフィールドによるエラーや脆弱性を防ぎます。
*   **パフォーマンス**:
    *   `syncMemberGroups` 関数では、複数のSupabaseクエリを `Promise.all` で並列実行し、パフォーマンスを向上させています。
    *   `revalidatePath` は、データ変更後にクライアント側で表示されるデータを最新の状態に保つために使用されます。頻繁すぎる呼び出しはパフォーマンスに影響を与える可能性があるため、必要な箇所でのみ使用することが重要です。
    *   `addMemberSimple` 関数では、`claim_code` の重複を防ぐために最大3回のリトライ処理が含まれています。
*   **ID生成**:
    *   メンバーの招待トークンやコード (`token`, `code`, `pin`) は、`crypto.randomUUID()` や `Math.random()` を使用して生成されます。これらはセキュリティ上十分なランダム性を持つように設計されています。