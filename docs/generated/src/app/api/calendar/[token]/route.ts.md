```markdown
---
source_hash: 613028006d2ee27ca63ad5c33b5b44b6
---

# src/app/api/calendar/[token]/route.ts の解説

## 1. 概要
このAPIエンドポイントは、指定されたカレンダートークンを使用してユーザーを認証し、そのユーザーが所属する全チームのイベント情報をiCalendar形式で提供します。これにより、外部カレンダーアプリ（Googleカレンダー、Outlookなど）へのイベント同期が可能になります。

## 2. 設計意図と役割
このAPIは、ユーザーが自身の予定を外部のカレンダーサービスで一元管理できるようにするために存在します。Supabaseをバックエンドとして利用し、認証、データ取得、iCalendarフォーマット生成といった一連の処理を担います。Route HandlerとしてNext.jsのAPIルート機能を利用し、ステートレスかつスケーラブルな設計を目指しています。
- **技術スタック**: Next.js (Route Handler), Supabase, TypeScript

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Request to /api/calendar/[token]] --> B{Extract Token from params};
    B --> C{Supabase: Authenticate User via token};
    C -- Invalid Token --> D[Return 404: Invalid Token];
    C -- Valid User --> E{Supabase: Get User's Teams};
    E --> F{Supabase: Get User's Admin/Owner Roles};
    E --> G{Supabase: Get User's Family Teams};
    F --> H{Combine all manageable team IDs};
    E & G --> I{Combine all team IDs for events};
    I --> J{Supabase: Fetch Events (last 3 months to next 1 year)};
    J --> K{Filter Events: Apply visibility rules};
    K --> L{Generate iCalendar (.ics) content};
    L --> M[Return 200: iCalendar File];
```

## 4. 主要な関数・コンポーネント
- **`GET(request: Request, { params }: { params: Promise<{ token: string }> })`**:
    - **役割**: APIエンドポイントのメインハンドラ。リクエストを受け取り、イベントデータを取得・整形してiCalendar形式で返却する。
    - **入力**:
        - `request`: HTTPリクエストオブジェクト。
        - `params`: URLパスパラメータ `{ token: string }`。
    - **出力**: `Response` オブジェクト。成功時はiCalendar形式のレスポンス（`Content-Type: text/calendar`）、認証失敗時やデータなしの場合は適切なステータスコードとメッセージ。

- **`createClient<Database>(...)`**:
    - **役割**: Supabaseクライアントを初期化。`NEXT_PUBLIC_SUPABASE_URL` と `SUPABASE_SERVICE_ROLE_KEY` を使用して、管理権限を持つクライアントを作成する。
    - **入力**: Supabase URL, Service Role Key。
    - **出力**: `SupabaseClient` インスタンス。

- **`supabaseAdmin.from(...).select(...).eq(...)`**:
    - **役割**: Supabaseデータベースからデータを取得するクエリ。`profiles`, `team_admins`, `teams`, `family_users`, `members` テーブルに対して実行される。
    - **入力**: テーブル名、選択するカラム、フィルタリング条件。
    - **出力**: クエリ結果のデータとエラー情報。

- **`formatICSDate(dateStr: string)`**:
    - **役割**: JavaScriptのDateオブジェクトをiCalendar仕様に準拠したUTC文字列形式（`YYYYMMDDTHHmmSSZ`）に変換するヘルパー関数。
    - **入力**: ISO 8601形式のDate文字列。
    - **出力**: iCalendar互換のDate文字列。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `profiles`: ユーザープロフィール。`calendar_token` カラムで認証に使用。`id` カラムはユーザーID。
    - `team_admins`: ユーザーとチームの管理者権限の関連。`team_id`, `role` を取得。
    - `teams`: チーム情報。`id`, `owner_id` を取得。
    - `family_users`: ユーザーが所属するファミリー情報。`family_id` を取得。
    - `members`: ファミリーとチームの関連。`family_id` を元に `team_id` を取得。
    - `events`: イベント情報。`id`, `team_id`, `title`, `start_at`, `end_at`, `location`, `description`, `scheduled_at` を取得。`teams(name)` でチーム名も結合して取得。

- **インポートしている主要ライブラリ**:
    - `@supabase/supabase-js`: Supabaseとの連携に使用。
    - `@/types/supabase`: Supabaseの型定義。

- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    - `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（管理権限用）。

## 6. セキュリティ・パフォーマンス上の注意点
- **認証**: `SUPABASE_SERVICE_ROLE_KEY` を使用しているため、このAPIキーが漏洩すると、強力な権限を持つ操作が可能になります。環境変数の管理には十分注意してください。`NEXT_PUBLIC_` プレフィックスが付いているURLはクライアントサイドからアクセス可能ですが、Service Role Keyはクライアントサイドに公開されないように、サーバーサイドのみで利用しています。
- **データ取得**: ユーザーが関わる全チームのイベントを一度に取得するため、チーム数やイベント数が多い場合、レスポンスタイムに影響が出る可能性があります。`gte`, `lte`, `in`, `order` 句を適切に使用し、データベース側でフィルタリング・ソートを行っています。
- **キャッシュ**: `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate` ヘッダーを設定し、クライアント側でのキャッシュを防いでいます。これは、カレンダーの予定が頻繁に更新される可能性があるため、常に最新の情報を取得するためです。
- **iCalendarフォーマット**: 特殊文字（カンマ、改行）のエスケープ処理を行っています。`LOCATION`や`DESCRIPTION`フィールドは、iCalendar仕様に準拠したエスケープを行う必要があります。
- **権限管理**: 管理権限を持つチームの予約投稿は常に表示し、一般ユーザーの予約投稿は未来のものは非表示にするロジックは、ユーザー体験とプライバシーを考慮したものです。