```markdown
---
source_hash: 61a3a84464398c457f67cf5a443acf0b
---

# src/app/teams/[id]/members/page.tsx の解説

## 1. 概要
このページは、特定のチームのメンバーとグループを管理するためのインターフェースを提供します。
ユーザーの権限に基づき、メンバー情報の表示、編集、招待、グループ管理機能へのアクセスを制御します。

## 2. 設計意図と役割
このファイルは、Next.jsのServer Componentsとして機能し、チームメンバー管理画面の初期データを取得・加工して、クライアントサイドのコンポーネント (`MembersGroupsClient`) へ渡す役割を担います。
Supabaseをバックエンドとして使用し、認証、メンバー、グループ、招待などのデータを取得・処理します。
ユーザーのロールに基づいてアクセス制御を行い、管理者権限がない場合はダッシュボードへリダイレクトします。
メールアドレス、招待コード、PIN、トークンなどの情報をメンバーデータと統合し、クライアント側で利用しやすい形式に整形します。

**技術スタック:**
- **Next.js (Server Components):** サーバーサイドでのデータ取得とレンダリングにより、初期表示速度とSEOを向上させます。
- **Supabase:** 認証、データベース、ストレージなどのバックエンドサービスとして利用します。
- **TypeScript:** 静的型付けにより、コードの可読性と保守性を高めます。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: MembersPage Component] --> B{Fetch User};
    B -- User Exists --> C{Fetch Team};
    B -- No User --> D[Redirect to /login];
    C -- Team Exists --> E{Determine User Role};
    C -- No Team --> F[Redirect to /];
    E -- Admin or Owner --> G[Fetch Groups];
    E -- Not Admin --> H[Redirect to /teams/[id]/dashboard];
    G --> I[Fetch Members];
    I --> J[Fetch Invitations];
    J --> K[Fetch Family Users (if needed)];
    K --> L[Build Family Email Map];
    I --> M[Build Invite Info Map];
    M --> N[Build Members Map (UnifiedMember)];
    N --> O[Add Team Owner to Members Map];
    O --> P[Generate Unified Members Array];
    P --> Q[Determine Grade Config];
    Q --> R[Render MembersGroupsClient];
```

## 4. 主要な関数・コンポーネント
- **`MembersPage({ params }: { params: Promise<{ id: string }> })`**:
    - **役割**: チームIDを基に、メンバー管理画面に必要なデータをサーバーサイドで取得・加工し、`MembersGroupsClient` コンポーネントにpropsとして渡す。
    - **入力**: `params` (Promise<{ id: string }>) - URLから取得されるチームID。
    - **出力**: `MembersGroupsClient` コンポーネント。
    - **詳細**:
        - Supabaseクライアントの初期化。
        - ユーザー認証状態の確認と未ログイン時のリダイレクト。
        - チーム情報の取得と存在確認、存在しない場合のリダイレクト。
        - 現在ログインしているユーザーのチーム内ロール（owner, admin, general）の判定。
        - 管理者権限がない場合、チームダッシュボードへリダイレクト。
        - グループ、メンバー、招待情報の並行取得。
        - 家族IDを基にしたメールアドレスの取得とマッピング。
        - 招待情報とメンバー情報をマッピングし、メールアドレス、招待コード、PIN、トークンを統合。
        - チームオーナー情報を取得し、メンバーマップに追加。
        - 統合されたメンバーリスト (`unifiedMembers`) を生成。
        - `grade_config` の設定（デフォルトまたはチーム設定）。
        - `MembersGroupsClient` コンポーネントのレンダリング。

## 5. データモデル・依存関係

### 利用しているSupabaseテーブル
- `teams`: チーム情報（`id`, `name`, `owner_id`, `base_graduation_age`, `grade_config`, `category`, `fiscal_year_start_month`, `fiscal_year_start_day` など）
- `groups`: グループ情報（`id`, `team_id`, `name` など）
- `members`: メンバー情報（`id`, `team_id`, `name`, `email`, `family_id`, `graduation_year`, `birthday`, `birth_month`, `claim_code`, `status`, `created_at`, `avatar_url` など）
- `team_admins`: チーム管理者ロール情報（`team_id`, `user_id`, `role` など）
- `family_users`: 家族とユーザーの関連情報（`family_id`, `user_id` など）
- `profiles`: ユーザープロフィール情報（`id`, `name`, `email` など）
- `group_members`: メンバーとグループの関連情報（`group_id`, `member_id` など）

### インポートしている主要ライブラリ・モジュール
- `@/utils/supabase/server`: Supabaseのサーバーサイドクライアントを生成。
- `./members-groups-client`: クライアントサイドのメンバー・グループ管理コンポーネント。
- `@/lib/grade-logic`: 学年計算ロジック（`DEFAULT_GRADE_CONFIG`, `GradeConfig`）。
- `@/lib/permissions`: ロールベースの権限チェック（`Role`, `hasRole`）。
- `next/navigation`: リダイレクト処理（`redirect`）。
- `@/types/app`: アプリケーション固有の型定義（`UnifiedMember`）。
- `@/types/supabase`: Supabaseの型定義（`Database`）。
- `@/actions/member-invite-actions`: メンバー招待関連のアクション（`getTeamInvitations`）。

### 依存している環境変数
- (明示的な環境変数の依存関係はこのファイルからは確認できませんが、Supabaseクライアントの初期化には `NEXT_PUBLIC_SUPABASE_URL` および `NEXT_PUBLIC_SUPABASE_ANON_KEY` が必要と想定されます。)

## 6. セキュリティ・パフォーマンス上の注意点
- **認証と認可**:
    - ユーザーがログインしていることを前提としています。未ログインの場合は`/login`へリダイレクトします。
    - チームメンバー管理画面へのアクセスは、`admin`以上のロールを持つユーザーに制限されています。それ以外のロールの場合は`/teams/[id]/dashboard`へリダイレクトします。
    - `hasRole` 関数によるロールチェックは、アプリケーションのセキュリティを維持するために重要です。
- **データ取得**:
    - `Promise.all` を使用して、複数のSupabaseクエリを並行して実行し、データ取得のパフォーマンスを最適化しています。
    - `select` クエリで必要なフィールドのみを取得するように指定し、データ転送量を削減しています。
    - RLS (Row Level Security) がSupabase側で適切に設定されていることが、データアクセス制御の観点から重要です。
- **データ加工**:
    - `Map` を活用して、大量のデータ（メンバー、招待情報、家族情報）を効率的に処理・マッピングしています。
    - `Array.from(new Set(...))` を使用して、重複する`family_id`を効率的に排除しています。
    - `inviteInfoMap` の構築では、`target_member_ids` に含まれるメンバーごとに招待情報（`email`, `code`, `pin`, `token`）をマッピングしています。
- **クライアントへのデータ渡し**:
    - 取得・加工したデータ（`teamId`, `teamName`, `initialGroups`, `initialMembers`, `gradeConfig` など）を、`MembersGroupsClient` コンポーネントへpropsとして渡しています。これにより、クライアント側での状態管理やUIレンダリングをシンプルに保ちます。
    - `invitations` の型アサーション (`as any`) は、型安全性を損なう可能性があるため、可能であればより具体的な型定義を適用することが望ましいです。
- **パフォーマンス**:
    - Server Componentsとして実行されるため、初期レンダリング時に多くの処理がサーバーサイドで行われます。これにより、クライアント側のJavaScriptバンドルサイズを抑えることができます。
    - ページネーションや無限スクロールなどの最適化は、データ量が増加した場合に検討が必要になる可能性があります。
```