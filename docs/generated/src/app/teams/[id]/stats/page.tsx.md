```markdown
---
source_hash: c1e01c85f7f2cb1cbee1c0f9b5ff0c61
---

# src/app/teams/[id]/stats/page.tsx の解説

## 1. 概要
このページは、特定のチームの統計情報を表示するためのものです。
チームの参加イベントやメンバーのデータを取得し、グラフ表示コンポーネントに渡します。
ログインユーザーがチームのマネージャー以上の権限を持つ場合にのみアクセス可能です。

## 2. 設計意図と役割
このファイルは、Next.jsのApp Routerを用いたサーバーコンポーネントとして実装されており、チームの統計情報表示機能を提供します。
APIエンドポイントとして機能し、必要なデータをSupabaseから取得・整形して、クライアントサイドでレンダリングされるチャートコンポーネント（`LazyCharts`）にpropsとして渡す役割を担います。
認証・認可チェックもこのサーバーコンポーネント内で行われ、不正なアクセスを防ぎます。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: TeamStatsPage Component] --> B{Fetch Team ID from params};
    B --> C[Create Supabase Client];
    C --> D[Get Authenticated User];
    D -- No User --> E[Redirect to /login];
    D -- User Exists --> F[Fetch Team Data from Supabase by teamId];
    F -- Team Not Found --> G[Redirect to /];
    F -- Team Found --> H{Determine User Role};
    H -- Owner --> I[Set Role to OWNER];
    H -- Admin --> J[Fetch Admin Role from 'team_admins'];
    J -- Role Found --> K[Set Role to Admin Role];
    H -- General --> L[Set Role to GENERAL];
    I --> M{Check if User has 'manager' role};
    K --> M;
    L --> M;
    M -- Not Manager --> N[Redirect to /teams/[teamId]/dashboard];
    M -- Manager --> O[Calculate Date: Six Months Ago];
    O --> P[Fetch Events from Supabase (last 6 months, for teamId)];
    P --> Q[Fetch Members from Supabase (for teamId)];
    Q --> R[Format Events for Stats];
    R --> S[Render LazyCharts Component with team.category, formattedEvents, and members];
    E --> Z[End];
    G --> Z;
    N --> Z;
```

## 4. 主要な関数・コンポーネント
- **`TeamStatsPage`**:
    - **役割**: チームの統計情報ページを表示するためのメインのサーバーコンポーネント。
    - **入出力**:
        - **入力**: `{ params: Promise<{ id: string }> }` - URLパラメータからチームIDを取得。
        - **出力**: `JSX.Element` - `LazyCharts`コンポーネントをレンダリングした結果。

- **`createClient`**:
    - **役割**: Supabaseクライアントインスタンスを作成するユーティリティ関数。
    - **入出力**:
        - **入力**: なし
        - **出力**: `SupabaseClient`インスタンス

- **`redirect`**:
    - **役割**: 指定されたURLにリダイレクトするNext.jsの関数。
    - **入出力**:
        - **入力**: `string` - リダイレクト先のURL。
        - **出力**: なし（リダイレクトを実行）

- **`hasRole`**:
    - **役割**: ユーザーのロールが指定された権限を持っているか判定するユーティリティ関数。
    - **入出力**:
        - **入力**: `Role`, `string` - ユーザーのロールと判定したい権限名。
        - **出力**: `boolean` - 権限があれば `true`、そうでなければ `false`。

- **`LazyCharts`**:
    - **役割**: 統計情報をグラフで表示するためのクライアントサイドコンポーネント（非同期インポート）。
    - **入出力**:
        - **入力**:
            - `category: string` - チームのカテゴリ。
            - `events: EventForStats[]` - 統計情報表示用に整形されたイベントリスト。
            - `members: Member[]` - チームのメンバーリスト。
        - **出力**: グラフ表示を含むUI。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`: チームの基本情報（`id`, `name`, `category`, `owner_id`）を取得。
    - `team_admins`: チーム管理者のロール情報を取得。
    - `events`: チームのイベント情報（`id`, `title`, `start_at`, `event_type`）と、それに紐づく参加者ステータス (`attendances`) を取得。
    - `members`: チームのメンバー情報（`graduation_year` など）を取得。

- **インポートしている主要ライブラリ**:
    - `next/navigation`: `createClient`（Supabase）、`redirect`（Next.jsルーティング）
    - `@/lib/permissions`: `Role`, `hasRole`（権限管理）
    - `@/lib/constants`: `ROLES`（ロール定義）
    - `@/types/app`: `EventForStats`（イベントデータの型定義）
    - `./lazy-charts`: `LazyCharts`（チャート表示コンポーネント、非同期インポート）

- **依存している環境変数**:
    - Supabaseクライアントの初期化に必要な環境変数（例: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` は `createClient` 関数内で参照される）

## 6. セキュリティ・パフォーマンス上の注意点
- **認証**: `supabase.auth.getUser()` により、ログインユーザーのみがアクセス可能であることを確認しています。未ログインの場合は `/login` へリダイレクトされます。
- **認可**: ユーザーのロール（オーナー、管理者、一般）を判定し、`'manager'` 以上の権限がない場合は、より詳細な情報が表示されないように `/teams/[teamId]/dashboard` へリダイレクトしています。
- **データ取得**: 必要なデータのみをSupabaseから取得しています。`events` は直近6ヶ月分に限定しており、パフォーマンスへの影響を軽減しています。
- **遅延ロード**: `LazyCharts` コンポーネントは `import("./lazy-charts")` のように非同期インポートされており、初期ロード時のバンドルサイズを削減し、パフォーマンスを向上させています。
- **データ整形**: `events` データは `EventForStats` 型に整形してから `LazyCharts` に渡しており、コンポーネント側でのデータ処理負荷を軽減しています。
```