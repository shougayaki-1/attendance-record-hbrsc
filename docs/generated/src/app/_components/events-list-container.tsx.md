```markdown
---
source_hash: bd49bda046eaca856679dd740cd42f23
---

# events-list-container.tsx の解説

## 1. 概要
このコンポーネントは、ユーザーが所属するチームのイベント一覧と、カレンダー表示用のイベントデータを取得・整形し、表示する役割を担います。ユーザーの権限や家族構成に基づいたイベントのフィルタリングも行います。

## 2. 設計意図と役割
`EventsListContainer` は、イベントリスト表示のバックエンドロジックをカプセル化するために設計されました。これにより、UIコンポーネント (`EventsClient`) はデータ取得や複雑なフィルタリングロジックから解放され、純粋な表示に集中できます。

**アーキテクチャ上の役割:**
*   **データ取得と整形**: Supabaseからイベントデータを取得し、UI表示に適した形式に変換します。
*   **フィルタリング**: ユーザーの所属チーム、管理権限、子供の学年・グループに基づいて、表示すべきイベントを絞り込みます。
*   **ページネーション**: イベント一覧のページネーション情報を生成します。

**使用している技術スタックの意図:**
*   **Next.js (Server Components)**: サーバーサイドでデータ取得とロジック処理を行うことで、初期ロードパフォーマンスを向上させ、APIキーなどの機密情報をクライアントに漏洩させないようにします。
*   **Supabase**: バックエンドデータベースおよび認証サービスとして利用し、イベントデータとユーザー関連データを管理します。
*   **TypeScript**: 型安全性を確保し、コードの可読性と保守性を向上させます。
*   **Utility Functions (`@/utils`, `@/lib`)**: 共通機能（Supabaseクライアント生成、ユーザーコンテキスト取得、権限チェック、定数定義）をモジュール化し、再利用性を高めています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[EventsListContainer: Props (page, per_page)] --> B{Supabase Client & User Context取得};
    B -- ユーザーコンテキスト存在 --> C{チームIDが存在するか？};
    C -- Yes --> D[チーム一覧取得];
    C -- No --> Z[nullを返す];
    D --> E[イベントリスト & カレンダーイベント用クエリ構築];
    E --> F[Supabaseへ並列クエリ実行];
    F --> G[リストデータ & カレンダーデータ & 総件数取得];
    G --> H[データ整形 & フィルタリング (isVisibleEvent)];
    H -- formattedEvents --> I[EventsClientへ渡す];
    H -- formattedCalendarEvents --> I;
    H -- myTeams --> I;
    G -- totalCount --> J[PaginationControlsへ渡す];
    I --> K((Render UI));
    J --> K;
```

## 4. 主要な関数・コンポーネント
*   **`EventsListContainer({ page, per_page }: Props)`**:
    *   **役割**: サーバーコンポーネントとして、イベントリスト表示に必要なデータの取得、整形、フィルタリング、およびページネーション情報の生成を行います。
    *   **入出力**:
        *   **入力**: `page` (現在のページ番号), `per_page` (1ページあたりの表示件数)
        *   **出力**: React Element (EventsClientとPaginationControlsを含む) または null (ユーザーコンテキストがない場合)
*   **`createClient()`**:
    *   **役割**: Supabaseのサーバーサイドクライアントを生成します。
    *   **入出力**: SupabaseClient インスタンス
*   **`getUserContext()`**:
    *   **役割**: 現在ログインしているユーザーのコンテキスト情報（所属チームID、管理可能チームID、ロールマップ、家族メンバー情報など）を取得します。
    *   **入出力**: UserContext オブジェクト または null
*   **`supabase.from("teams").select(...)`**:
    *   **役割**: ユーザーが所属するチームのIDリストから、チーム名とロゴURLを取得します。
    *   **入出力**: チームデータの配列 (`{ id: string, name: string }[]`)
*   **`supabase.from("events").select(..., { count: "exact" })`**:
    *   **役割**: 現在日付以降のイベントを、指定されたページ範囲で取得します。リスト表示用の詳細データ（チーム名、ロゴURL、参加ステータス）を含みます。
    *   **入出力**: イベントデータの配列 (`EventWithMyAttendance[]`) と総件数 (`totalCount`)
*   **`supabase.from("events").select(...)` (カレンダー用)**:
    *   **役割**: 過去1年〜未来1年の範囲で、ユーザーが所属するチームのイベントID、開始日時、スケジュール日時、対象卒業年度、対象グループIDを取得します。カレンダー表示のマーカー用です。
    *   **入出力**: イベントデータの配列 (`Partial<EventWithTeam>[]`)
*   **`isVisibleEvent(event: any)`**:
    *   **役割**: 各イベントが現在のユーザーにとって表示可能かどうかを判定します。管理権限、スケジューリング日時、ロール、子供の学年・グループとのマッチングを考慮します。
    *   **入出力**: boolean (true: 表示可能, false: 非表示)
*   **`EventsClient`**:
    *   **役割**: `EventsListContainer` から渡された整形済みのイベントデータを受け取り、実際のイベントリストとカレンダー表示をレンダリングするクライアントサイドコンポーネントです。
    *   **入出力**: `events` (表示用イベントデータ), `calendarEvents` (カレンダー用イベントデータ), `teams` (ユーザー所属チームリスト)
*   **`PaginationControls`**:
    *   **役割**: ページネーションのUI（次へ/前へボタン、総件数表示）をレンダリングします。
    *   **入出力**: `hasNextPage`, `hasPrevPage`, `totalCount`

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   `teams`: チーム情報（`id`, `name`, `logo_url`など）
    *   `events`: イベント情報（`id`, `team_id`, `start_at`, `scheduled_at`, `target_grad_years`, `target_group_ids`など）
    *   `attendances`: イベントへの参加ステータス情報（`event_id`, `member_id`, `status`など）
    *   `members`: ユーザーの家族メンバー情報（`id`, `team_id`, `graduation_year`, `group_members`など）
    *   `roles`: ユーザーとチームのロールマッピング情報（`user_id`, `team_id`, `role`など）

*   **インポートしている主要ライブラリ**:
    *   `@/utils/supabase/server`: Supabaseサーバーサイドクライアント生成ユーティリティ
    *   `@/app/events/events-client`: イベントリストおよびカレンダー表示コンポーネント
    *   `@/components/ui/pagination-controls`: ページネーションUIコンポーネント
    *   `@/lib/fetchers`: ユーザーコンテキスト取得ユーティリティ
    *   `@/lib/permissions`: 権限チェックユーティリティ
    *   `@/lib/constants`: 定数（`ATTENDANCE_STATUS`など）
    *   `@/types/app`: アプリケーション固有の型定義（`EventWithTeam`, `EventWithMyAttendance`など）

*   **依存している環境変数**:
    *   Supabaseの接続情報（`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` など - `createClient` 関数内で利用される想定）

## 6. セキュリティ・パフォーマンス上の注意点

*   **セキュリティ**:
    *   **RLS (Row Level Security)**: SupabaseのRLSポリシーが適切に設定されていることを前提としています。ユーザーが自身の権限でアクセスできるデータのみを取得できるように、データベースレベルでのアクセス制御が重要です。
    *   **機密情報**: サーバーコンポーネントとして実行されるため、Supabaseの秘密鍵などの機密情報がクライアントに漏洩するリスクはありません。
*   **パフォーマンス**:
    *   **データ取得の最適化**: 必要なデータのみを選択し (`select`)、`range` を使ってページング対象のデータのみを取得しています。
    *   **並列処理**: `Promise.all` を使用して、リスト表示用とカレンダー表示用のクエリを並列実行し、APIラウンドトリップの時間を短縮しています。
    *   **フィルタリングロジック**: `isVisibleEvent` 関数は、サーバーサイドで実行されるため、クライアントに不要なデータが渡されることを防ぎます。ただし、この関数内のロジックが複雑になると、サーバー負荷が増大する可能性があります。必要に応じて、より効率的なクエリへの置き換えや、キャッシュ戦略の検討が望ましいです。
    *   **キャッシュ**: Next.jsのデータキャッシュ戦略（デフォルトのDynamic Rendering）に依存しています。必要に応じて、`fetch` オプションでのキャッシュ制御（`cache: 'no-store'`, `next: { revalidate: ... }` など）を検討することで、パフォーマンスやデータ鮮度を調整できます。
    *   **データ整形**: `map` 関数によるデータ整形は、取得データ量が多い場合にパフォーマンスに影響を与える可能性があります。不要なデータ取得がないか、再度確認することが推奨されます。
```