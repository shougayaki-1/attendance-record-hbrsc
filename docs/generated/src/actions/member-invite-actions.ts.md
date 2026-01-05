```markdown
---
source_hash: c3f7c6d5df0a2daccf813e95ff1f22bf
---

# member-invite-actions.ts の解説

## 1. 概要
このファイルは、ユーザー招待の生成、承認、管理を行うためのサーバーアクション群を提供します。チームメンバーの追加や招待リンクの管理といった、招待に関わる一連の業務ロジックをカプセル化しています。

## 2. 設計意図と役割
本ファイルは、Next.js の App Router 環境下で、サーバーサイドで安全かつ効率的にメンバー招待処理を実行するために設計されています。Supabase をバックエンドとして利用し、認証・認可、データベース操作を担います。特に、管理権限を持つユーザーのみが招待を発行・管理できるようなセキュリティ要件を満たしつつ、招待リンクの生成やコード/PINによる認証といったユーザーフレンドリーな機能を提供します。 `syncMemberGroups` のような他のアクションとの連携により、招待承認後のメンバーグループ同期までをカバーします。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[User Action] --> B{Server Action Call};

    subgraph Member Invitation Actions
        B --> C{createMemberInvite};
        B --> D{acceptMemberInviteByCode};
        B --> E{acceptMemberInvite};
        B --> F{getTeamInvitations};
        B --> G{regenerateAllTeamInvitations};
        B --> H{cancelInvitation};
        B --> I{bulkManageMembers};
    end

    C --> J[Supabase: Create Invite];
    D --> K[Supabase Admin: Find Invite by Code/PIN];
    E --> L[Supabase Admin: Find Invite by Token];
    F --> M[Supabase: Fetch Invites];
    G --> N[Supabase Admin: Delete Invites, Create Invites];
    H --> O[Supabase: Delete Invite];
    I --> P[Supabase: Bulk Operations (Placeholder)];

    K --> Q[processInvite];
    L --> Q;

    Q --> R[Supabase Admin: Get/Create Family];
    Q --> S[Supabase Admin: Link Member to Family/Team];
    Q --> T[syncMemberGroups];
    Q --> U[Supabase Admin: Upsert Team Admin Role];
    Q --> V[Supabase Admin: Mark Invite as Used];
    Q --> W[Supabase Admin: Delete Other Invites by Email];
    Q --> X[revalidatePath];

    T --> Y[Other Member Actions];
    X --> Z[Client-side Cache Invalidation];

    %% Helper functions
    subgraph Helper Functions
        AA[createAdminClient]
        AB[normalizeEmail]
    end

    C -- uses --> AB;
    D -- uses --> AA;
    E -- uses --> AA;
    G -- uses --> AA;
    D -- calls --> AA;
    E -- calls --> AA;
    G -- calls --> AA;
    K -- uses --> AA;
    L -- uses --> AA;
    Q -- uses --> AA;
    N -- uses --> AA;
```

## 4. 主要な関数・コンポーネント

-   **`createMemberInvite(teamId: string, memberIds: string[], role: string = 'general')`**:
    指定されたチームに、指定されたメンバーIDリスト（およびロール）を持つ招待を作成または更新します。
    -   **入力**: `teamId` (招待を発行するチームID), `memberIds` (招待対象メンバーのID配列), `role` (招待対象メンバーのロール、デフォルトは 'general')
    -   **出力**: 招待トークン (string) またはエラー
    -   **処理**:
        1.  ユーザー認証と管理者権限の確認。
        2.  招待対象メンバーのメールアドレスを取得。
        3.  既存の未使用かつ有効な招待が存在する場合、メンバーIDをマージして更新。
        4.  新規招待の場合、ユニークなトークン、コード、PIN、有効期限を生成し、データベースに保存。

-   **`acceptMemberInviteByCode(code: string, pin: string)`**:
    招待コードとPINを使用して招待を受け入れます。
    -   **入力**: `code` (招待コード), `pin` (招待PIN)
    -   **出力**: `{ success: true }` または `{ success: false, message: string }`
    -   **処理**:
        1.  ユーザー認証。
        2.  コードとPINで有効かつ未使用の招待を管理者クライアントで検索。
        3.  招待が見つかった場合、`processInvite` 関数を呼び出し、招待を処理。

-   **`acceptMemberInvite(token: string)`**:
    招待トークンを使用して招待を受け入れます。
    -   **入力**: `token` (招待トークン)
    -   **出力**: `{ success: true }` または `{ success: false, message: string }`
    -   **処理**:
        1.  ユーザー認証。
        2.  トークンで有効かつ未使用の招待を管理者クライアントで検索。
        3.  招待が見つかった場合、`processInvite` 関数を呼び出し、招待を処理。

-   **`processInvite(supabaseAdmin: any, user: any, invite: any)`**:
    招待を受け入れた後の実際の処理を実行する内部ヘルパー関数。
    -   **入力**: `supabaseAdmin` (Supabase管理者クライアント), `user` (認証済みユーザーオブジェクト), `invite` (招待データオブジェクト)
    -   **出力**: `{ success: true }` または `{ success: false, message: string }`
    -   **処理**:
        1.  ユーザーの家族データ取得または新規作成。
        2.  招待対象メンバーを家族に紐付け、`claim_code` をクリア。`syncMemberGroups` を呼び出しグループを同期。
        3.  招待ロールに基づいて `team_admins` テーブルを更新。
        4.  招待を「使用済み」としてマーク。
        5.  同じメールアドレス宛の他の未使用招待を削除。
        6.  パスをリバリデーション。

-   **`getTeamInvitations(teamId: string): Promise<InvitationData[]>`**:
    指定されたチームの、未承認かつ有効な招待リストを取得します。
    -   **入力**: `teamId` (チームID)
    -   **出力**: `InvitationData` 型の招待リスト
    -   **処理**:
        1.  ユーザー認証と管理者権限の確認。
        2.  指定チームの未承認・有効な招待を取得。
        3.  招待対象メンバーの名前を取得し、`target_names` を生成。

-   **`regenerateAllTeamInvitations(teamId: string, expiresIn: string = "30")`**:
    指定されたチームのすべての未承認招待を削除し、まだチームに紐付いていないアクティブメンバーに対して新規招待を再生成します。
    -   **入力**: `teamId` (チームID), `expiresIn` (招待の有効期限日数または "forever")
    -   **出力**: `{ success: true, count: number }` または `{ success: false, message: string }`
    -   **処理**:
        1.  ユーザー認証と管理者権限の確認。
        2.  既存の未承認招待をすべて削除。
        3.  チームに紐付いていないアクティブメンバーをすべて取得。
        4.  メンバーをメールアドレスでグルーピングし、招待を生成。
        5.  メールアドレスを持たないメンバーは個別に招待を生成。
        6.  生成した招待を一括でデータベースに挿入。
        7.  パスをリバリデーション。

-   **`cancelInvitation(inviteId: string, teamId: string)`**:
    指定された招待IDの招待をキャンセル（削除）します。
    -   **入力**: `inviteId` (キャンセルする招待のID), `teamId` (チームID)
    -   **出力**: `{ success: true }` または `{ error: string }`
    -   **処理**:
        1.  招待をデータベースから削除。
        2.  パスをリバリデーション。

-   **`bulkManageMembers(teamId: string, rows: any[], origin: string, expiresIn: string = "30")`**:
    複数メンバーの追加、更新、削除などを一括で行うためのプレースホルダー関数。
    -   **入力**: `teamId`, `rows` (操作対象のデータ配列), `origin` (リクエスト元URL), `expiresIn` (招待有効期限)
    -   **出力**: `BulkResult` 型の結果
    -   **処理**: 現在はダミー実装。実際の処理は省略されています。

-   **`createAdminClient()`**:
    Supabase のサービスロールキーを使用した管理者権限を持つクライアントを生成するヘルパー関数。
-   **`normalizeEmail(email: string | null | undefined)`**:
    メールアドレスをトリムし、小文字に変換するヘルパー関数。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    -   `members`: チームメンバー情報 (id, name, email, role, family_id, team_id, status)
    -   `member_invitations`: 招待情報 (id, token, team_id, target_member_ids, role, created_by, expires_at, used_at, code, pin, email)
    -   `families`: 家族情報 (id, name, owner_id)
    -   `family_users`: ユーザーと家族の紐付け (family_id, user_id)
    -   `team_admins`: チーム管理者情報 (team_id, user_id, role)

-   **インポートしている主要ライブラリ**:
    -   `@supabase/supabase-js`: Supabase クライアントライブラリ
    -   `next/cache`: `revalidatePath` によるキャッシュ無効化
    -   `@/lib/auth-check`: `requireAdminRole` による管理者権限チェック
    -   `@/types/supabase`: Supabase 型定義
    -   `@/actions/member-actions`: `syncMemberGroups`, `ensureDefaultGroups` (依存関係)
    -   `@/lib/grade-logic`: `calculateGraduationYearFromDob` (コメントアウトされており、現時点では不要だがエラー回避のため残留)

-   **依存している環境変数**:
    -   `NEXT_PUBLIC_SUPABASE_URL`: Supabase プロジェクトの URL
    -   `SUPABASE_SERVICE_ROLE_KEY`: Supabase のサービスロールキー (管理者権限用)

## 6. セキュリティ・パフォーマンス上の注意点

-   **認証・認可**:
    -   全てのサーバーアクションで `createClient` を使用し、ユーザー認証状態を確認しています。
    -   `requireAdminRole` 関数により、チーム管理者のみが招待関連のアクション（作成、再生成、キャンセル）を実行できることを保証しています。
    -   Supabase のサービスロールキー (`SUPABASE_SERVICE_ROLE_KEY`) は、サーバーサイドでのみ使用し、クライアントサイドに漏洩しないように厳重に管理する必要があります。
-   **データバリデーション**:
    -   `normalizeEmail` 関数でメールアドレスを正規化し、大文字小文字の区別や前後の空白による重複を防いでいます。
    -   招待コードやPINはランダムに生成されますが、`acceptMemberInviteByCode` では `toUpperCase()` でコードを正規化しています。
    -   `bulkManageMembers` はプレースホルダーであり、実際のデータバリデーションロジックは実装されていません。本番環境での利用には、入力データの検証処理を追加する必要があります。
-   **パフォーマンス**:
    -   `regenerateAllTeamInvitations` では、既存招待の削除、メンバー取得、招待生成、一括挿入という複数のステップを踏みます。大量のメンバーがいる場合、処理に時間がかかる可能性があるため、非同期処理やキューイングの検討も考えられます。
    -   `getTeamInvitations` では、招待リスト取得後にメンバー名を別途取得しており、`N+1` 問題を防ぐために `in` 句でまとめて取得しています。
    -   `revalidatePath("/")` は、サーバーアクション実行後にクライアントサイドのキャッシュを無効化し、最新のデータを表示するために重要です。
-   **脆弱性**:
    -   招待トークン、コード、PINはランダムに生成されますが、極めて低い確率で推測される可能性はゼロではありません。機密性の高い情報（例: 招待されたユーザーの個人情報）を招待リンク自体に含めることは避けるべきです。
    -   `processInvite` 関数内で、同じメールアドレス宛の招待が複数存在する場合、`delete().eq("team_id", invite.team_id).ilike("email", invite.email).neq("id", invite.id)` で既存の招待を削除しています。このロジックは、意図しない招待の削除を防ぐために慎重なテストが必要です。
```