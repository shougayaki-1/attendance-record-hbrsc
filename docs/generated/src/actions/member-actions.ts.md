---
source_hash: ad0a4c641de5d00a78be12d8bc26abd6
---

# src/actions/member-actions.ts の解説

## 1. 概要
このファイルは、メンバー管理に関するサーバーアクション（バックエンド処理）を定義します。チーム内のメンバーの追加、更新、削除、グループ管理、およびそれらの同期処理を行います。

## 2. 設計意図と役割
このファイルは、Next.jsのApp Router環境におけるサーバーサイドアクションとして機能します。クライアントサイドからのリクエストを受け取り、Supabase Databaseとのやり取り、認証、データバリデーション、キャッシュの無効化（revalidatePath）などを実行します。これにより、APIルートを別途作成する手間を省き、よりシンプルなバックエンドロジックの実装を可能にします。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[クライアントリクエスト] --> B{サーバーアクション実行};
    B --> C{認証・権限チェック};
    C -- OK --> D{データバリデーション};
    C -- NG --> E[エラーレスポンス];
    D -- OK --> F{Supabase操作};
    D -- NG --> E;
    F --> G[キャッシュ無効化];
    G --> H[成功レスポンス];
    F --> H;
    E --> A;
    H --> A;

    subgraph データ同期
        I[グループ自動同期] --> J[メンバーグループ更新];
        J --> K[チームメンバー全体同期];
    end

    subgraph メンバー管理
        L[メンバー追加] --> M[メンバー更新];
        M --> N[メンバー削除];
        N --> O[メンバーアーカイブ/復元];
        O --> P[ユーザーロール更新];
    end

    subgraph グループ管理
        Q[グループ作成・更新] --> R[グループ削除];
    end

    B -- メンバー追加/更新 --> L;
    B -- メンバー更新 --> M;
    B -- メンバー削除 --> N;
    B -- メンバーアーカイブ/復元 --> O;
    B -- ユーザーロール更新 --> P;
    B -- グループ作成/更新 --> Q;
    B -- グループ削除 --> R;
    B -- チームメンバーグループ同期 --> K;
```

## 4. 主要な関数・コンポーネント

-   **`upsertGroup(formData: FormData)`**:
    *   役割: グループの作成または更新を行います。
    *   入力: `FormData` (id, teamId, name, parentId, targetGradOffsets)。
    *   出力: `ActionResponse` (success, error, fieldErrors)。

-   **`deleteGroup(id: string, teamId: string)`**:
    *   役割: 指定されたIDのグループを削除します。
    *   入力: `string` (group id), `string` (teamId)。
    *   出力: `ActionResponse` (success, error)。

-   **`ensureDefaultGroups(teamId: string)`**:
    *   役割: 指定されたチームに「選手」と「スタッフ」グループが存在しない場合に作成します。
    *   入力: `string` (teamId)。
    *   出力: なし (void)。

-   **`syncMemberGroups(teamId: string, memberId: string)`**:
    *   役割: メンバーの役割や卒業年、チームの年度設定に基づき、所属すべきグループを自動的に更新します。
    *   入力: `string` (teamId), `string` (memberId)。
    *   出力: なし (void)。

-   **`syncAllTeamMembersGroups(teamId: string)`**:
    *   役割: チーム全体のメンバーのグループ所属を同期します。管理者権限が必要です。
    *   入力: `string` (teamId)。
    *   出力: `ActionResponse` (success, error, count)。

-   **`saveManualGroups(supabaseAdmin, memberId: string, groupIds: string[])`**:
    *   役割: メンバーの手動グループ所属を保存・更新します。
    *   入力: Supabase Admin Client, `string` (memberId), `string[]` (groupIds)。
    *   出力: なし (void)。

-   **`addMemberSimple(formData: FormData)`**:
    *   役割: 新しいメンバーをチームに追加します。招待コード生成や招待状の作成も行います。
    *   入力: `FormData` (teamId, name, birthday, role, email, avatar_url, groups, expiresIn)。
    *   出力: `ActionResponse` (success, error, fieldErrors)。

-   **`addMember(formData: FormData)`**:
    *   役割: `addMemberSimple` のエイリアスです。

-   **`updateMember(formData: FormData)`**:
    *   役割: 既存のメンバー情報を更新します。家族情報やチーム管理者のロール更新も連動して行われます。
    *   入力: `FormData` (id, teamId, name, birthday, role, email, avatar_url, groups)。
    *   出力: `ActionResponse` (success, error, fieldErrors)。

-   **`deleteMember(memberId: string, teamId: string)`**:
    *   役割: メンバーを削除します。関連するストレージファイル、招待状、グループ所属、出席記録も削除されます。
    *   入力: `string` (memberId), `string` (teamId)。
    *   出力: `ActionResponse` (success, error)。

-   **`unarchiveMember(memberId: string, teamId: string)`**:
    *   役割: アーカイブされたメンバーをアクティブ状態に戻します。
    *   入力: `string` (memberId), `string` (teamId)。
    *   出力: `ActionResponse` (success, error)。

-   **`updateUserRole(teamId: string, userId: string, newRole: string)`**:
    *   役割: チーム内のユーザーの管理権限（ロール）を更新します。
    *   入力: `string` (teamId), `string` (userId), `string` (newRole)。
    *   出力: `ActionResponse` (success, error)。

-   **`getArchivableMembers(teamId: string)`**:
    *   役割: 卒業年が現在の年度より前の、アーカイブ可能なメンバーリストを取得します。
    *   入力: `string` (teamId)。
    *   出力: `{ success: boolean; error?: string; members?: Member[] }`。

-   **`bulkArchiveMembers(teamId: string, memberIds: string[])`**:
    *   役割: 指定されたメンバーIDのリストをまとめてアーカイブします。
    *   入力: `string` (teamId), `string[]` (memberIds)。
    *   出力: `ActionResponse` (success, error, count)。

-   **`getMemberFamilyDetails(teamId: string, targetId: string, type: 'member' | 'user')`**:
    *   役割: メンバーまたはユーザーIDを基に、その人物の家族構成（本人、親、子）の詳細情報を取得します。
    *   入力: `string` (teamId), `string` (targetId), `'member' | 'user'` (type)。
    *   出力: `FamilyDetails | null`。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    *   `groups`: グループ情報 (id, team_id, name, parent_group_id, target_grad_offsets)
    *   `group_members`: メンバーとグループの多対多関連
    *   `members`: メンバー情報 (id, team_id, name, birthday, graduation_year, role, avatar_url, email, family_id, status, claim_code)
    *   `teams`: チーム情報 (id, fiscal_year_start_month, fiscal_year_start_day, base_graduation_age, category, owner_id)
    *   `team_admins`: チーム管理者のロール情報 (team_id, user_id, role)
    *   `profiles`: ユーザープロフィール情報 (id, name, avatar_url, email)
    *   `family_users`: 家族とユーザーの関連 (family_id, user_id)
    *   `member_invitations`: メンバー招待情報 (id, token, team_id, target_member_ids, role, created_by, expires_at, used_at, email, code, pin)
    *   `attendances`: 出席記録 (member_id, ...)

-   **インポートしている主要ライブラリ**:
    *   `@supabase/supabase-js`: Supabase SDK
    *   `next/cache`: `revalidatePath`
    *   `@lib/constants`: `ROLES` (ロール定義)
    *   `@lib/grade-logic`: `calculateGraduationYearFromDob`, `getCurrentFiscalYear` (学年計算ロジック)
    *   `@lib/schemas`: `memberSchema`, `groupSchema` (Zodスキーマによるバリデーション)
    *   `@lib/auth-check`: `requireAdminRole` (管理者権限チェック)
    *   `@types/supabase`: Supabase型定義
    *   `zod`: データバリデーションライブラリ
    *   `crypto`: UUID生成

-   **依存している環境変数**:
    *   `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    *   `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（サーバーサイドからフルアクセスするために使用）。

## 6. セキュリティ・パフォーマンス上の注意点

*   **認証と認可**:
    *   全てのサーバーアクションは、まず`createClient()`で認証済みクライアントを作成し、`supabase.auth.getUser()`でユーザーの存在を確認します。
    *   管理者権限が必要な操作 (`requireAdminRole`) では、チームIDとユーザーIDを渡して権限チェックを行います。
    *   SupabaseのRow Level Security (RLS) ポリシーも併用されることを想定しています。
*   **データバリデーション**:
    *   `zod` を使用して、フォームデータや入力値を厳格にバリデーションしています。これにより、不正なデータがデータベースに保存されるのを防ぎます。`safeParse` を使用し、エラーハンドリングを適切に行っています。
*   **サービスロールキーの利用**:
    *   `createAdminClient` 関数では `SUPABASE_SERVICE_ROLE_KEY` を使用しています。これは、バックエンドから（RLSをバイパスして）データベースにフルアクセスするためのキーであり、クライアントサイドには絶対に公開してはいけません。このキーはサーバーサイドでのみ使用されるべきです。
*   **パフォーマンス**:
    *   `revalidatePath()` を使用して、データ更新後にキャッシュを無効化し、最新のデータを表示できるようにしています。
    *   `syncMemberGroups` では、`Promise.all` を使用して複数のSupabaseクエリを並列実行し、パフォーマンスを向上させています。
    *   `getMemberFamilyDetails` では、Admin Client を使用し、必要に応じて `Promise.all` を活用してデータ取得を効率化しています。
*   **コード生成の競合**:
    *   `addMemberSimple` では、`claim_code` の生成時に一意性を保証するため、最大3回のリトライ処理を行っています。`23505` はSupabaseのユニーク制約違反エラーコードです。
*   **招待コードとPIN**:
    *   `addMemberSimple` では、招待コード (`code`) とPIN (`pin`) を生成し、`member_invitations` テーブルに保存しています。これらの値は、メンバーがチームに参加するための認証に使用されます。`crypto.randomUUID()` や `Math.random()` を使用して安全な値を生成します。