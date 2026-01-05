```markdown
---
source_hash: 18c58a3847589da6be464213f2881d41
---

# src/app/teams/[id]/dashboard/page.tsx の解説

## 1. 概要
このページは、特定のチームのダッシュボードを表示します。
チームメンバーの一覧と、チームに関連するイベントの一覧を表示し、ユーザーの権限に応じて表示内容を調整します。

## 2. 設計意図と役割
このファイルは、Next.js のサーバーコンポーネントとして実装されており、特定のチームIDに基づいた動的なダッシュボード画面を提供することを目的としています。
Supabase をバックエンドとして利用し、認証、チーム情報、チーム管理権限の取得を行います。
`TeamMemberList` および `TeamEventList` コンポーネントにチームID、ユーザー権限などの必要な情報を渡し、表示を委譲することで、UIの責務を分離しています。
`Suspense` コンポーネントを利用して、リスト表示のローディング状態を効率的に管理し、ユーザーエクスペリエンスを向上させています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: Team Dashboard Page] --> B{Get Team ID from params};
    B --> C[Create Supabase Client];
    C --> D[Get Authenticated User];
    D --> E{Fetch Team Details};
    E -- Error or Not Found --> F[Call notFound()];
    E -- Success --> G{Fetch Team Admin Role};
    G -- No Admin Role --> H[Determine User Role (General)];
    G -- Admin Role Found --> I[Determine User Role (Admin/Owner)];
    H --> J[Parse Grade Config];
    I --> J;
    J --> K[Prepare Team Member List Props];
    J --> L[Prepare Team Event List Props];
    K --> M[Render TeamMemberList Component (Suspense)];
    L --> N[Render TeamEventList Component (Suspense)];
    M --> O[Display Dashboard];
    N --> O;
```

## 4. 主要な関数・コンポーネント
- **`TeamDashboardPage({ params }: { params: Promise<{ id: string }> })`**:
    - 役割: チームダッシュボードページコンポーネント。サーバーサイドで実行され、必要なデータを取得し、子コンポーネントに渡します。
    - 入力: `params`: チームIDを含むPromise。
    - 出力: チームダッシュボードのUI。
- **`createClient()`**:
    - 役割: Supabaseクライアントインスタンスを作成します。
    - 入力: なし。
    - 出力: Supabaseクライアントインスタンス。
- **`supabase.auth.getUser()`**:
    - 役割: 現在認証されているユーザー情報を取得します。
    - 入力: なし。
    - 出力: ユーザー情報を含むオブジェクト。
- **`supabase.from("teams").select(...).eq("id", id).single()`**:
    - 役割: 指定されたIDのチーム詳細情報をSupabaseから取得します。
    - 入力: `id`: 取得したいチームのID。
    - 出力: チーム情報、またはエラー。
- **`supabase.from("team_admins").select("role").eq("team_id", id).eq("user_id", user?.id || "").maybeSingle()`**:
    - 役割: 現在のユーザーが指定チームの管理者であるかを確認し、そのロールを取得します。
    - 入力: `id`: チームID, `user?.id`: ユーザーID。
    - 出力: 管理者ロール情報、またはnull。
- **`safeParseGradeConfig(team.grade_config)`**:
    - 役割: `team.grade_config`を安全にパースし、型ガードを適用します。
    - 入力: `team.grade_config`: チームの設定データ。
    - 出力: パースされた`gradeConfig`オブジェクト、またはデフォルト値。
- **`Suspense`**:
    - 役割: 非同期コンポーネント（`TeamMemberList`, `TeamEventList`）のローディング状態を管理します。
    - 入力: `fallback`: ローディング中に表示するUI（`DashboardListSkeleton`）、`children`: 表示するコンポーネント。
    - 出力: ローディング中またはデータ取得完了後のUI。
- **`TeamMemberList`**:
    - 役割: チームメンバーの一覧を表示するクライアントコンポーネント。
    - 入力: `teamId`, `teamCategory`, `gradeConfig`, `fMonth`, `fDay`, `userRole`。
    - 出力: チームメンバーリストUI。
- **`TeamEventList`**:
    - 役割: チームイベントの一覧を表示するクライアントコンポーネント。
    - 入力: `teamId`, `teamName`, `logoUrl`, `userRole`。
    - 出力: チームイベントリストUI。
- **`DashboardListSkeleton`**:
    - 役割: リスト表示のローディング中に表示されるスケルトンUI。
    - 入力: なし。
    - 出力: スケルトンUI。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`: チームの基本情報（ID, 名前, ロゴURL, カテゴリー, 学年設定, 会計年度開始月日, オーナーID, 基本卒業年齢など）
    - `team_admins`: チーム管理者とそのロール情報
- **インポートしている主要ライブラリ**:
    - `next/navigation` (`notFound`): ページが見つからなかった場合の処理
    - `react` (`Suspense`): 非同期コンポーネントのローディング管理
    - `@/utils/supabase/server`: Supabaseサーバーサイドクライアント
    - `@/lib/permissions` (`Role`): ユーザーロールの型定義
    - `@/lib/constants` (`ROLES`): 定義済みのロール定数
    - `@/lib/type-guards` (`safeParseGradeConfig`): 学年設定の安全なパース
    - `@/app/_components/team-member-list`: チームメンバーリストコンポーネント
    - `@/app/_components/team-event-list`: チームイベントリストコンポーネント
    - `@/components/skeletons`: スケルトンローディングコンポーネント
- **依存している環境変数**:
    - (明示的にコード内で参照されている環境変数はなし。Supabaseクライアントの初期化に関連する環境変数は `createClient` 関数内にカプセル化されていると想定される。)

## 6. セキュリティ・パフォーマンス上の注意点
- **認証と認可**:
    - `supabase.auth.getUser()` でログインユーザーを特定し、`team_admins` テーブルとの照合、および `owner_id` との比較によってユーザーのロール（OWNER, ADMIN, GENERAL）を決定しています。これにより、権限に基づいた情報表示や操作の制御が可能です。
    - `user?.id || ""` のように、ユーザーが存在しない場合でもエラーにならないように配慮されています。
- **データ取得**:
    - チーム情報は軽量なため、ページコンポーネントで直接取得していますが、リストコンポーネント（`TeamMemberList`, `TeamEventList`）は `Suspense` でラップされており、それぞれのコンポーネント内で非同期にデータを取得します。これにより、ダッシュボード全体のロードを待たずに、部分的な表示が可能になります。
    - Supabase の RLS (Row Level Security) が適切に設定されていることが前提となります。
- **パフォーマンス**:
    - `Suspense` の利用は、ローディング体験の向上に寄与します。
    - `grade_config` のパースには `safeParseGradeConfig` を使用し、不正なデータによるランタイムエラーを防いでいます。
    - `fiscal_year_start_month` および `fiscal_year_start_day` が `null` の場合はデフォルト値（4月1日）が使用されます。
    - ページ全体で `grid` レイアウトを使用しており、レスポンシブな表示が期待できます。
```