source_hash: b174bfc3038a14c7280d65e7124ee772
---

# team-event-list.tsx の解説

## 1. 概要
このコンポーネントは、特定のチームが持つ今後のイベントリストを表示します。
イベントは日付順にソートされ、最大10件まで表示されます。
ユーザーの権限に応じて、予約済みのイベントも表示対象となります。

## 2. 設計意図と役割
このコンポーネントは、チームダッシュボードや詳細ページなどで、メンバーや関係者に対してチームの活動予定を分かりやすく提示することを目的としています。
Supabaseをバックエンドとして利用し、イベントデータをリアルタイムに取得・表示します。
UIコンポーネントには、shadcn/uiを採用し、一貫性のあるデザインとアクセシビリティを確保しています。
`hasRole` 関数による権限チェックを組み込むことで、表示するイベントの制御を行い、情報へのアクセスを適切に管理します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Props (teamId, teamName, logoUrl, userRole)] --> B{createClient()};
    B --> C[Supabase: eventsテーブルからデータ取得];
    C -- フィルタリング --> D{
        - start_atが現在以降
        - team_idが一致
        - 取得カラム: id, title, start_at, location, scheduled_at, attendances(status)
        - 並び順: start_at ascending
        - 件数制限: 20件
    };
    D --> E[データ整形: EventWithTeam型];
    E -- フィルタリング --> F{
        - ユーザーロールが'manager'なら全件表示
        - scheduled_atが存在しない、または現在日時以前なら表示
    };
    F -- 並び替え --> G[slice(0, 10)];
    G --> H{
        - events.length > 0: イベントリスト表示
        - events.length === 0: 「予定はありません」表示
    };
    H -- UI描画 --> I[Cardコンポーネント];
    I -- イベントループ --> J[各イベントの表示];
    J -- 描画要素 --> K[日付・曜日表示];
    J -- 描画要素 --> L[イベントタイトル];
    J -- 描画要素 --> M[予約済バッジ (条件付き)];
    J -- 描画要素 --> N[時間、場所表示];
    L -- 日付・時刻フォーマット --> O[formatJst];
    N -- 日付・時刻フォーマット --> O;
    J -- 権限チェック --> P[hasRole];
```

## 4. 主要な関数・コンポーネント
- **`TeamEventList({ teamId, teamName, logoUrl, userRole }: Props)`**:
    - 役割: 指定されたチームの今後のイベントリストをレンダリングするReact Server Component。
    - 入力:
        - `teamId`: 表示対象のチームID (string)。
        - `teamName`: チーム名 (string)。
        - `logoUrl`: チームのロゴURL (string | null)。
        - `userRole`: 現在ログインしているユーザーのロール (Role)。
    - 出力: イベントリストを表示するUI (JSX.Element)。

- **`createClient()`**:
    - 役割: Supabaseクライアントインスタンスを作成するユーティリティ関数。
    - 入力: なし。
    - 出力: Supabaseクライアントインスタンス。

- **`formatJst(date: string, format: string)`**:
    - 役割: 与えられた日付文字列を指定されたフォーマットで日本時間 (JST) で整形する関数。
    - 入力:
        - `date`: フォーマットする日付文字列。
        - `format`: 出力フォーマット文字列 (例: "M/d", "E", "HH:mm")。
    - 出力: フォーマットされた日付/時刻文字列。

- **`hasRole(userRole: Role, requiredRole: Role)`**:
    - 役割: ユーザーのロールが指定されたロール以上であるか判定する関数。
    - 入力:
        - `userRole`: ユーザーの現在のロール。
        - `requiredRole`: 必須とするロール。
    - 出力: ロールが条件を満たす場合は `true`、それ以外は `false`。

- **`Card`, `CardContent`, `CardHeader`, `CardTitle` (shadcn/ui)**:
    - 役割: UIのカードレイアウトを構成するためのコンポーネント。

- **`Badge` (shadcn/ui)**:
    - 役割: イベントのステータス（予約済など）を表示するためのバッジコンポーネント。

- **`CalendarDays`, `Clock` (lucide-react)**:
    - 役割: UIアイコンを表示するためのコンポーネント。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `events`: イベント情報が格納されているテーブル。`id`, `title`, `start_at`, `location`, `scheduled_at`, `team_id` カラムを利用。
    - `attendances`: イベントへの参加状況が格納されているテーブル。`status` カラムを利用。

- **インポートしている主要ライブラリ**:
    - `next/server`: React Server Components のためのユーティリティ。
    - `@supabase/supabase-js`: Supabase SDK。
    - `@/utils/supabase/server`: Supabaseクライアントのサーバーサイド用ラッパー。
    - `@/components/ui/*`: shadcn/ui のUIコンポーネント。
    - `lucide-react`: アイコンライブラリ。
    - `@/lib/date-utils`: 日付フォーマットユーティリティ (`formatJst`)。
    - `@/lib/permissions`: ロールベースの権限管理ユーティリティ (`Role`, `hasRole`)。
    - `@/types/app`: アプリケーション固有の型定義 (`EventWithTeam`)。

- **依存している環境変数**:
    - Supabaseの接続情報 (SUPABASE_URL, SUPABASE_ANON_KEY) は、`createClient` 関数内で利用される。これらの変数は、`.env` ファイルなどで設定されていることが想定される。

## 6. セキュリティ・パフォーマンス上の注意点
- **データ取得**: `select` で必要なカラムのみを指定し、`limit(20)` で件数を制限しているため、不要なデータ転送を最小限に抑えています。
- **権限管理**: `hasRole` 関数を使用して、`manager` ロール以外のユーザーには `scheduled_at` が過去のイベントのみを表示するようにフィルタリングしています。このロジックはサーバーサイドで実行されるため、クライアント側での不正なデータ取得を防ぎます。
- **イベント数制限**: 取得したデータは `slice(0, 10)` で最大10件に絞られて表示されます。これはUIのパフォーマンスと可読性を向上させるための措置です。
- **キャッシュ**: このコンポーネントはReact Server Component (RSC) として動作するため、Next.jsのデフォルトのキャッシュ戦略が適用されます。必要に応じて、`fetch` オプションや `revalidate` ディレクティブを用いてキャッシュ戦略を調整することを検討してください。
- **タイムゾーン**: `formatJst` 関数により、日本時間 (JST) での表示が保証されています。サーバーのタイムゾーン設定に依存せず、一貫した日付・時刻表示を実現します。