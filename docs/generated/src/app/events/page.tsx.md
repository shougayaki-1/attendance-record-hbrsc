---
source_hash: 7afc0242fbf61929c47cd731f76ac4b3
---

# src/app/events/page.tsx の解説

## 1. 概要
このファイルは、ユーザーが所属するチームのイベント一覧と、カレンダー表示用のイベントデータを取得・表示するページコンポーネントです。
ユーザーはログインしている必要があり、自身の権限や家族情報に基づいて表示されるイベントがフィルタリングされます。
イベントは日付順にソートされ、ページネーション機能も提供されます。

## 2. 設計意図と役割
`src/app/events/page.tsx` は、Next.jsのサーバーコンポーネントとして、ユーザー認証、データ取得、およびクライアントコンポーネントへのデータ受け渡しを担います。
アーキテクチャ上は、プレゼンテーション層の一部であり、バックエンド（Supabase）から取得したイベントデータを、UI表示を行う `EventsClient` コンポーネントに渡す役割を持ちます。
認証には `supabase.auth.getUser()` を、データ取得には Supabase client library を使用しています。
ページネーションには `next/navigation` の `redirect` と、カスタムコンポーネント `PaginationControls` を利用しています。
イベントの表示ロジックは、ユーザーの権限（チーム管理者、オーナー、コーチ）や、家族メンバーの属性（卒業年度、所属グループ）に基づいて動的にフィルタリングされるように設計されています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Start: EventsPage Component] --> B{User Authentication};
    B -- Authenticated --> C[Fetch User Data];
    B -- Not Authenticated --> D[Redirect to /login];
    C --> E[Fetch User's Teams & Roles from Supabase];
    E --> F[Fetch Family User & Members from Supabase];
    F --> G[Determine All Relevant Team IDs];
    G --> H[Fetch Teams Data];
    H --> I[Fetch Events for List View];
    H --> J[Fetch Events for Calendar View];
    I --> K[Apply Filtering Logic to List Events];
    J --> L[Apply Filtering Logic to Calendar Events];
    K --> M[Prepare Data for EventsClient (List)];
    L --> N[Prepare Data for EventsClient (Calendar)];
    M --> O[Render EventsClient Component];
    N --> O;
    O --> P[Render PaginationControls];
    P --> Q[End];

    subgraph Supabase Data Fetching
        E
        F
        H
        I
        J
    end

    subgraph Event Filtering
        K
        L
    end

    subgraph Rendering
        O
        P
    end
```

## 4. 主要な関数・コンポーネント
- **`EventsPage` (async function)**:
    - **役割**: サーバーコンポーネントとして、ユーザー認証、関連データの取得、およびクライアントコンポーネント `EventsClient` へのデータ受け渡しを行います。
    - **入出力**:
        - **入力**: `searchParams` (Promise<{ [key: string]: string | string[] | undefined }>) - URLのクエリパラメータ。ページ番号や1ページあたりの表示件数などを指定します。
        - **出力**: JSX (React Server Component) - イベント一覧とカレンダー表示を含むページUI。

- **`createClient`**:
    - **役割**: Supabaseクライアントインスタンスを生成します。
    - **入出力**:
        - **出力**: Supabase Client Instance

- **`redirect` (from `next/navigation`)**:
    - **役割**: 指定されたURLへユーザーをリダイレクトさせます。
    - **入出力**:
        - **入力**: redirect先のパス文字列 (例: "/login")

- **`EventsClient` (import)**:
    - **役割**: イベント一覧とカレンダー表示をクライアントサイドでレンダリングするコンポーネント。
    - **入出力**:
        - **入力**:
            - `events`: EventWithTeam[] - リスト表示用のイベントデータ。
            - `calendarEvents`: Partial<EventWithTeam>[] - カレンダー表示用のイベントデータ。
            - `teams`: { id: string; name: string }[] - ユーザーが所属するチームのリスト。

- **`PaginationControls` (import)**:
    - **役割**: ページネーションのUI（前へ/次へボタン、総件数表示）を提供するコンポーネント。
    - **入出力**:
        - **入力**:
            - `hasNextPage`: boolean - 次ページがあるか否か。
            - `hasPrevPage`: boolean - 前ページがあるか否か。
            - `totalCount`: number - 全てのイベントの総件数。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `users`: 認証ユーザー情報
    - `team_admins`: チーム管理者ロール情報
    - `family_users`: ユーザーと家族の紐付け情報
    - `members`: 家族メンバー情報（チーム所属、卒業年度など）
    - `group_members`: メンバーとグループの紐付け情報
    - `teams`: チーム情報（オーナー、名前、ロゴURLなど）
    - `events`: イベント情報（日時、チームID、ターゲット情報など）
    - `attendances`: イベントへの出欠状況

- **インポートしている主要ライブラリ**:
    - `next/navigation`: `createClient`, `redirect`
    - `@supabase/supabase-js`: Supabaseクライアントライブラリ (via `createClient`)
    - `@/utils/supabase/server`: Supabaseサーバーサイドクライアント生成ユーティリティ
    - `@/components/ui/pagination-controls`: カスタムページネーションコンポーネント
    - `@/types/app`: アプリケーション固有の型定義 (`EventWithTeam`など)
    - `@/lib/constants`: 定数定義 (`ATTENDANCE_STATUS`, `ROLES`など)
    - `@/lib/permissions`: 権限チェックロジック (`hasRole`など)

- **依存している環境変数**:
    - SupabaseのURLとanon key ( `createClient` 経由で利用)

## 6. セキュリティ・パフォーマンス上の注意点
- **認証**:
    - `redirect("/login")` により、未認証ユーザーはイベントページにアクセスできません。
    - ユーザーの権限（オーナー、管理者、コーチ）および家族情報に基づいて、表示されるイベントがフィルタリングされるため、認可（Authorization）の観点も考慮されています。

- **パフォーマンス**:
    - イベントデータの取得はサーバーサイドで行われるため、クライアントサイドでの初回ロードパフォーマンスは比較的良好です。
    - `Promise.all` を使用して、リスト表示用とカレンダー表示用のイベントデータを並列で取得しており、データ取得の効率化を図っています。
    - ページネーションが実装されており、一度に大量のデータをロードしないように制御しています。
    - イベントのフィルタリングロジックは、`isVisibleEvent` 関数内で実行されます。このロジックが複雑化すると、サーバーサイドの処理負荷が増加する可能性があります。大量のチームやメンバーがいる場合、パフォーマンスチューニングが必要になることがあります。
    - `exact` カウント取得は、ページネーションのための総件数取得に必要ですが、パフォーマンスに影響を与える可能性があるため、必要最低限にするか、別の方法（例: cache-aside）を検討する余地があります。

- **データ整合性**:
    - `events` テーブルの `start_at` や `scheduled_at` などの日付情報は、比較およびソートの基準となります。これらのデータが正確であることを保証する必要があります。
    - ターゲット情報 (`target_grad_years`, `target_group_ids`) と `members` テーブルの `graduation_year` および `group_members` 間の関連性が、イベント表示の正確性に不可欠です。

- **その他**:
    - `searchParams` がPromiseであるため、`await searchParams` で同期的に展開しています。これはNext.jsのサーバーコンポーネントにおけるURLパラメータの取り扱い方です。
    - `any[]` 型アノテーションが複数箇所で使用されています。これらの型をより具体的に定義することで、コードの可読性と保守性を向上させることができます。