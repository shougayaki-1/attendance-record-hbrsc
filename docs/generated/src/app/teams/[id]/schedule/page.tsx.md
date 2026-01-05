```markdown
---
source_hash: 798a495adf31702f44febb7f0b39cf77
---

# src/app/teams/[id]/schedule/page.tsx の解説

## 1. 概要
このページは、特定のチームのイベントスケジュールを表示します。
ユーザーはログインしている必要があり、チームの管理者権限に応じて表示されるイベントがフィルタリングされます。
ページネーション機能も備わっており、過去のイベントは非表示になります。

## 2. 設計意図と役割
このファイルは、Next.jsのサーバーコンポーネントとして、チーム固有のイベントスケジュール情報を取得し、クライアントサイドで表示するための基盤を提供します。
Supabaseをバックエンドとして利用し、認証、認可、データ取得を担います。
イベントリストとカレンダー表示用のデータをそれぞれ取得し、`EventsClient`コンポーネントに渡すことで、動的なUI表示を実現します。
また、`PaginationControls`コンポーネントと連携し、ページネーション機能を提供します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[start: TeamSchedulePage Component] --> B{Authentication & Authorization Check};
    B -- User not logged in --> C[redirect to /login];
    B -- User logged in --> D[Create Supabase Client];
    D --> E[Fetch User and Team/Admin Roles];
    E --> F{User Role Determination};
    F --> G[Parse Search Params for Pagination];
    G --> H[Calculate Pagination Offsets];
    H --> I[Get Current Date and One Year Later Date];
    I --> J[Query Supabase for Schedule Events (List View)];
    I --> K[Query Supabase for Schedule Events (Calendar View)];
    J --> L[Process List Events (Format & Filter)];
    K --> M[Process Calendar Events (Filter)];
    L --> N[Render EventsClient Component];
    M --> N;
    N --> O[Render PaginationControls Component];
    O --> P[end];

    subgraph Event Data Fetching
        J
        K
    end

    subgraph Event Data Processing
        L
        M
    end

    subgraph UI Components
        N
        O
    end
```

## 4. 主要な関数・コンポーネント
- **`TeamSchedulePage` (async function)**:
    - **役割**: チームのスケジュールページを表示するメインのサーバーコンポーネント。認証、認可、データ取得、およびUIコンポーネントのレンダリングを担当します。
    - **入力**:
        - `params`: `Promise<{ id: string }>` - チームIDを含む。
        - `searchParams`: `Promise<{ [key: string]: string | string[] | undefined }>` - ページネーション情報（`page`, `per_page`）を含む。
    - **出力**: JSX要素 (スケジュール表示UI)。

- **`createClient()`**:
    - **役割**: Supabaseクライアントインスタンスを作成します。
    - **入力**: なし。
    - **出力**: Supabaseクライアントインスタンス。

- **`supabase.auth.getUser()`**:
    - **役割**: 現在ログインしているユーザー情報を取得します。
    - **入力**: なし。
    - **出力**: `data: { user: User | null }` - ユーザーオブジェクトまたはnull。

- **`supabase.from("teams").select(...)`**:
    - **役割**: 指定されたチームIDの`owner_id`を取得します。
    - **入力**: `eq("id", teamId)`。
    - **出力**: `data: { owner_id: string } | null`。

- **`supabase.from("team_admins").select(...)`**:
    - **役割**: 指定されたチームとユーザーIDに紐づく管理者のロールを取得します。
    - **入力**: `eq("team_id", teamId)`, `eq("user_id", user.id)`。
    - **出力**: `data: { role: Role } | null`。

- **`redirect("/login")`**:
    - **役割**: ユーザーがログインしていない場合にログインページにリダイレクトします。
    - **入力**: リダイレクト先のパス (`"/login"`)。
    - **出力**: なし (リダイレクトが発生)。

- **`hasRole(role: Role, requiredRole: 'manager' | ...)`**:
    - **役割**: ユーザーのロールが指定されたロール（例: 'manager'）以上であるかを確認します。
    - **入力**: 現在のユーザーロール、比較対象のロール。
    - **出力**: `boolean`。

- **`formatEvents(eventList: typeof rawEvents): EventWithTeam[]`**:
    - **役割**: Supabaseから取得した生イベントデータを、アプリケーションで使用する`EventWithTeam`型に変換・整形します。`teams`や`attendances`のネストされたデータを適切にマッピングします。
    - **入力**: Supabaseから取得したイベントデータの配列。
    - **出力**: 整形された`EventWithTeam`型の配列。

- **`EventsClient` (Component)**:
    - **役割**: 取得したイベントデータを元に、クライアントサイドでインタラクティブなイベントリストやカレンダー表示をレンダリングします。
    - **入力**: `events`, `calendarEvents`, `teams`, `isTeamContext`。
    - **出力**: UI要素。

- **`PaginationControls` (Component)**:
    - **役割**: ページネーションのUI（前へ/次へボタン、ページ数表示など）をレンダリングします。
    - **入力**: `hasNextPage`, `hasPrevPage`, `totalCount`。
    - **出力**: UI要素。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`: チーム情報を保持。`owner_id`を取得するために使用。
    - `team_admins`: チーム管理者とそのロールを紐づける。
    - `events`: イベント情報を保持。`team_id`, `start_at`, `scheduled_at`などを取得。`attendances`とのリレーションも利用。
    - `attendances`: イベントへの参加状況を保持。`status`, `note`, `member_id`を取得。

- **インポートしている主要ライブラリ**:
    - `next/navigation` (import { redirect } from "next/navigation"): ページリダイレクトに使用。
    - `@/utils/supabase/server` (import { createClient } from "@/utils/supabase/server"): Supabaseクライアントのサーバーサイドインスタンス作成に使用。
    - `@/app/events/events-client` (import { EventsClient } from "@/app/events/events-client"): イベント表示用クライアントコンポーネント。
    - `@/components/ui/pagination-controls` (import { PaginationControls } from "@/components/ui/pagination-controls"): ページネーションUIコンポーネント。
    - `@/lib/permissions` (import { Role, hasRole } from "@/lib/permissions"): ユーザーロールと権限チェックに使用。
    - `@/lib/constants` (import { ROLES } from "@/lib/constants"): ロール定数（例: `ROLES.GENERAL`）の定義。
    - `@/types/app` (import { EventWithTeam } from "@/types/app"): イベントデータの型定義。

- **依存している環境変数**:
    - Supabaseの接続情報（`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` など）は、`createClient`関数内で参照されるため、直接このファイルで指定する必要はありませんが、アプリケーション全体で設定されている必要があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **認証**: ユーザーがログインしていない場合は`redirect("/login")`によりアクセスが拒否されます。
- **認可**: チームのオーナーまたは管理者は、すべてのイベント（予約投稿を含む）を表示できます。一般ユーザーは、`scheduled_at`が現在時刻よりも未来のイベント（予約投稿）は表示されません。これは`isManager`フラグとイベントフィルタリングロジックで実現されています。
- **データ取得**:
    - イベントリストとカレンダー用イベントは`Promise.all`を使用して並列で取得し、パフォーマンスを向上させています。
    - ページネーション (`range(start, end)`) を利用して、一度に取得するイベント数を制限し、クライアントへのデータ転送量を削減しています。
    - 「今日以降」のイベントのみを取得することで、不要な過去データの取得を防いでいます。
- **型安全性**: Supabaseからの戻り値は、`formatEvents`関数によってアプリケーション固有の型(`EventWithTeam`)に変換されており、型安全性が保たれています。`as any`の使用は不要になっています。
- **SQLインジェクション**: Supabaseクライアントライブラリは、プレースホルダを使用してクエリを構築するため、一般的なSQLインジェクションのリスクは低いです。
- **パフォーマンス**: クライアントコンポーネント (`EventsClient`, `PaginationControls`) にデータを渡すことで、サーバーサイドでの過度なレンダリングを防ぎ、クライアントサイドでのインタラクティブ性を高めています。
```