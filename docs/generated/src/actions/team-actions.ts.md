```markdown
---
source_hash: 4d087bf28e45b0c5f5a29e03a5d596b4
---

# team-actions.ts の解説

## 1. 概要
このファイルは、ユーザーがアプリケーション上でチームを作成、設定変更、削除、オーナー権限移譲を行うためのバックエンドロジックを定義しています。Supabaseをバックエンドとして利用し、ユーザー認証、データベース操作、キャッシュの無効化を行います。

## 2. 設計意図と役割
このファイルは、Next.jsのApp Routerにおけるサーバーアクションとして機能します。クライアントサイドからのリクエストを受け付け、認証されたユーザーの操作に基づいてSupabaseデータベースを操作し、チームに関連するデータを永続化・管理します。これにより、APIルートを別途作成することなく、サーバーサイドのロジックを直接実行できます。使用している技術スタックは以下の通りです。

-   **Next.js App Router**: サーバーアクションによるバックエンドロジックの実装。
-   **Supabase**: 認証、データベース、ストレージのバックエンドサービス。
-   **Zod**: フォームデータのバリデーション。
-   **TypeScript**: 型安全性の確保。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Client Request] --> B(Server Action);
    B -- Authenticate User --> C{User Logged In?};
    C -- Yes --> D{Action Type};
    C -- No --> E[Return Error: Login Required];

    D -- createTeam --> F[Validate Form Data (createTeamWizardSchema)];
    F -- Valid --> G[Create Team in Supabase];
    G -- Success --> H[Create Default & Sport-Specific Groups];
    H -- Success --> I[Revalidate Path "/"];
    I --> J[Return Success Response];
    F -- Invalid --> K[Return Field Errors];
    G -- Error --> L[Return Error: Team Creation Failed];
    H -- Error --> M[Log Group Creation Error];

    D -- updateTeamConfig --> N[Validate Form Data (teamConfigSchema)];
    N -- Valid --> O[Fetch Team Data];
    O -- Team Found --> P{User has Permission (Owner or Admin)?};
    P -- Yes --> Q[Parse Config Data (eventTypeConfig, gradeConfig)];
    Q --> R[Update Team in Supabase];
    R -- Success --> S{Logo Changed?};
    S -- Yes --> T[Delete Old Logo from Supabase Storage];
    T -- Success --> U[Revalidate Paths];
    U --> V[Return Success Response];
    R -- Error --> W[Return Error: Config Save Failed];
    P -- No --> X[Return Error: Permission Denied];
    O -- Team Not Found --> Y[Return Error: Team Not Found];

    D -- deleteTeam --> Z[Fetch Team Data];
    Z -- Team Found --> AA{User is Owner?};
    AA -- Yes --> AB[Delete Team Logo from Storage];
    AB --> AC[Delete Member Avatars from Storage];
    AC --> AD[Delete Groups];
    AD --> AE[Delete Team];
    AE -- Success --> AF[Revalidate Path "/"];
    AF --> AG[Return Success Response];
    AA -- No --> AH[Return Error: Permission Denied];
    Z -- Team Not Found --> AI[Return Error: Team Not Found];
    AE -- Error --> AJ[Return Error: Deletion Failed];

    D -- transferTeamOwnership --> AK[Fetch Team Owner];
    AK -- Team Found --> AL{User is Current Owner?};
    AL -- Yes --> AM{New Owner is Different?};
    AM -- Yes --> AN[Remove New Owner from Team Admins];
    AN --> AO[Update Team Owner in Supabase];
    AO -- Success --> AP[Upsert Current User as Admin];
    AP --> AQ[Revalidate Paths];
    AQ --> AR[Return Success Response];
    AO -- Error --> AS[Return Error: Transfer Failed];
    AL -- No --> AT[Return Error: Permission Denied];
    AM -- No --> AU[Return Error: Already Owner];
    AK -- Team Not Found --> AV[Return Error: Team Not Found];
```

## 4. 主要な関数・コンポーネント

-   **`createTeam(formData: FormData): Promise<ActionResponse>`**:
    -   **役割**: 新しいチームを作成します。ユーザー認証、フォームデータのバリデーション、Supabaseへのチーム情報保存、および競技に応じた初期グループの作成を行います。
    -   **入力**: `FormData`オブジェクト (name, category, sportType を含む)。
    -   **出力**: `ActionResponse`オブジェクト。成功時には `success: true` と `teamId` を、失敗時には `error` メッセージや `fieldErrors` を返します。
    -   **詳細**: `createTeamWizardSchema` を使用して入力データを検証し、`teams` テーブルにチーム情報を挿入します。`sportType` に基づいて `groups` テーブルに初期グループを作成します。

-   **`updateTeamConfig(formData: FormData): Promise<ActionResponse>`**:
    -   **役割**: 既存のチーム設定（名称、イベントタイプ設定、ロゴ、会計年度開始日、学年設定など）を更新します。
    -   **入力**: `FormData`オブジェクト (teamId, name, eventTypeConfig, logoUrl, fiscalYear*, gradeConfig, base_graduation_age などを含む)。
    -   **出力**: `ActionResponse`オブジェクト。成功時には `success: true` を、失敗時には `error` メッセージや `fieldErrors` を返します。
    -   **詳細**: `teamConfigSchema` によるバリデーション後、チームのオーナーまたは管理者権限を確認します。ロゴが変更された場合は、古いロゴファイルをSupabase Storageから削除します。

-   **`deleteTeam(teamId: string): Promise<ActionResponse>`**:
    -   **役割**: 指定されたチームを削除します。チームオーナーのみが実行可能です。関連するアセット（ロゴ、メンバーアバター）も削除します。
    -   **入力**: `teamId` (string)。
    -   **出力**: `ActionResponse`オブジェクト。成功時には `success: true` を、失敗時には `error` メッセージを返します。
    -   **詳細**: チームのオーナー権限を確認後、Supabase Storageから関連画像を削除し、`groups` テーブル、`teams` テーブルからデータを削除します。

-   **`transferTeamOwnership(teamId: string, newOwnerId: string): Promise<ActionResponse>`**:
    -   **役割**: チームのオーナー権限を他のユーザーに移譲します。現在のオーナーのみが実行可能です。
    -   **入力**: `teamId` (string), `newOwnerId` (string)。
    -   **出力**: `ActionResponse`オブジェクト。成功時には `success: true` を、失敗時には `error` メッセージを返します。
    -   **詳細**: 現在のオーナー権限を確認後、`teams` テーブルの `owner_id` を更新します。移譲元ユーザーは `team_admins` テーブルに管理者ロールとして追加されます。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    -   `teams`: チームの基本情報（ID, 名前, カテゴリ, オーナーID, 会計年度設定, ロゴURL, 学年設定など）。
    -   `groups`: チーム内のグループ情報（ID, チームID, 名前）。
    -   `team_admins`: チーム管理者情報（チームID, ユーザーID, ロール）。
    -   `members`: チームメンバー情報（アバターURLなど、削除処理で参照）。

-   **インポートしている主要ライブラリ**:
    -   `@supabase/supabase-js`: Supabaseとのインタラクション用。
    -   `next/cache`: `revalidatePath` によるキャッシュ無効化。
    -   `zod`: スキーマ定義とデータバリデーション。
    -   `@/utils/supabase/server`: Supabaseクライアントのサーバーサイドインスタンス化。
    -   `@/lib/schemas`: データバリデーションスキーマ。
    -   `@/lib/constants`: 定数（例: `ROLES`）。
    -   `@/types/supabase`: Supabaseの型定義。

-   **依存している環境変数**:
    -   `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    -   `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabaseプロジェクトの匿名キー。

## 6. セキュリティ・パフォーマンス上の注意点

-   **認証と認可**: 全てのサーバーアクションは、まずユーザーの認証状態を確認します。`updateTeamConfig`、`deleteTeam`、`transferTeamOwnership` では、操作を実行するユーザーがチームのオーナーまたは管理者であるかの認可チェックを厳格に行っています。
-   **データバリデーション**: `zod` を用いて、クライアントから送信される全てのフォームデータに対して厳格なバリデーションを実施しています。これにより、不正なデータや意図しない形式のデータがデータベースに保存されるのを防ぎます。
-   **Supabase RLS (Row Level Security)**: SupabaseのRLSポリシーが適切に設定されていることを前提としています。このコードはRLSをバイパスするものではなく、RLSと連携して動作します。
-   **キャッシュ管理**: チームデータの変更（作成、更新、削除）後には `revalidatePath` を使用して、関連するパスのキャッシュを無効化しています。これにより、クライアントは常に最新のデータを取得できます。
-   **ストレージ管理**: `deleteTeam` および `updateTeamConfig` 関数では、不要になった画像ファイルをSupabase Storageから確実に削除する処理が含まれています。これにより、ストレージ容量の無駄遣いを防ぎます。エラーハンドリングを適切に行い、削除に失敗した場合でも処理が中断しないようにしています。
-   **SQLインジェクション対策**: Supabaseクライアントライブラリを使用しており、クエリパラメータのサニタイズはライブラリ側で処理されるため、直接的なSQLインジェクションのリスクは低いです。しかし、`formData.get()` などで取得した値を直接SQLクエリに埋め込む場合は注意が必要です（このコードではZodによるバリデーションで型安全性を担保しています）。
---
```