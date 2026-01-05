```markdown
source_hash: 51bf2cb96c4d2e8fea082888ab9d1b14
---

# src/app/information/[id]/page.tsx の解説

## 1. 概要
このページは、個別の「お知らせ」の詳細を表示します。お知らせのタイトル、内容、作成日時、重要度、予約状況などを確認できます。また、管理者権限を持つユーザーは、お知らせの編集や削除、閲覧状況の確認が可能です。

## 2. 設計意図と役割
このコンポーネントは、Next.jsのApp Routerを使用したサーバーコンポーネントとして実装されており、特定の「お知らせ」の詳細情報を表示するためのルートセグメントとして機能します。
- **情報表示**: データベースから取得したお知らせの詳細情報を、整形されたUIでユーザーに提供します。
- **認証・認可**: Supabase Authを使用してユーザー認証を行い、ユーザーのロールに基づいて閲覧・管理権限を制御します。
- **動的データ取得**: サーバーサイドでSupabaseから必要なデータを非同期に取得し、ページ生成時のパフォーマンスを向上させます。
- **UIコンポーネント**: shadcn/uiのコンポーネント（Card, Badge, Buttonなど）を活用し、一貫性のあるモダンなUIを実現しています。
- **状態管理・インタラクション**: `MarkReadTrigger`、`DeleteAnnouncementButton`、`EditAnnouncementDialog`、`ReadStats`といったクライアントコンポーネントを組み込み、既読管理や編集・削除、閲覧状況の可視化といったインタラクティブな機能を提供します。
- **リンク生成**: `LinkifiedText` コンポーネントを用いて、お知らせ本文中のURLを自動的にリンク化し、利便性を向上させています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Start: Request for /information/[id]] --> B{Fetch User};
    B -- Logged In --> C{Initialize Supabase Clients};
    B -- Not Logged In --> D[Redirect to /login];

    C --> E{Fetch Announcement by ID};
    E -- Found --> F{Fetch Team Data};
    E -- Not Found --> G[notFound()];

    F --> H{Determine User Role};
    H -- Role Calculation --> I{Check Management Permission};

    I -- Can Manage --> J[Set canManage = true];
    I -- Cannot Manage --> K[Set canManage = false];

    J --> L{Check if Scheduled and User is Not Manager};
    K --> L;

    L -- Scheduled & Not Manager --> M[notFound()];
    L -- Not Scheduled or Is Manager --> N[Fetch Target Users & Read Records];

    N --> O[Process Users and Reads];
    O --> P[Prepare announcementForEdit data];

    P --> Q[Render Page Components];
    Q --> R{Display Announcement Details};
    Q --> S{Display Navigation Buttons};
    Q --> T{Display Edit/Delete Buttons (if canManage)};
    Q --> U[Render MarkReadTrigger];
    Q --> V[Render ReadStats];

    D --> Z[End];
    G --> Z;
    M --> Z;
    R --> Z;
    S --> Z;
    T --> Z;
    U --> Z;
    V --> Z;

    subgraph Data Fetching
        B
        C
        E
        F
        H
        N
    end

    subgraph Authorization
        B
        H
        I
        J
        K
        L
        M
    end

    subgraph Rendering
        Q
        R
        S
        T
        U
        V
    end
```

## 4. 主要な関数・コンポーネント

- **`InformationDetailPage({ params }: { params: Promise<{ id: string }>; })`**:
    - **役割**: `src/app/information/[id]` ルートのメインサーバーコンポーネント。指定されたIDのお知らせ詳細を取得・表示し、認証・認可、関連データの取得、UIレンダリングを行います。
    - **入力**: `params` (Promise<{ id: string }>) - URLパスから取得されるお知らせのID。
    - **出力**: JSX (HTML構造)。
    - **内部処理**:
        - URLパラメータから `id` を取得。
        - Supabaseクライアントを初期化。
        - ユーザー認証情報を取得。未認証の場合はログインページへリダイレクト。
        - 管理用Supabaseクライアントを初期化（サービスロールキー使用）。
        - 指定IDのお知らせと関連チーム情報を取得。取得できない場合は `notFound()` を実行。
        - ユーザーのロール（`general`, `owner`, `manager`）を判定。
        - 管理権限 (`canManage`) を判定。
        - お知らせが予約済みで、かつユーザーが管理者でない場合は `notFound()` を実行。
        - お知らせの対象となるユーザー（オーナー、管理者、スタッフ、メンバーの保護者）を特定。
        - 対象ユーザーのプロフィール情報を取得。
        - お知らせの既読データを取得。
        - 編集用のお知らせデータを整形。
        - UIコンポーネント（`MarkReadTrigger`, `Card`, `Button`, `Badge`, `LinkifiedText`, `ReadStats`など）をレンダリング。

- **`createClient()`**:
    - **役割**: サーバーサイドでSupabaseクライアントインスタンスを生成します。
    - **入力**: なし。
    - **出力**: Supabaseクライアントインスタンス。

- **`createSupabaseClient<Database>(...)`**:
    - **役割**: 管理権限（サービスロールキー）を持つSupabaseクライアントインスタンスを生成します。
    - **入力**: Supabase URL, Supabase Service Role Key。
    - **出力**: Supabaseクライアントインスタンス（型定義付き）。

- **`notFound()`**:
    - **役割**: Next.jsの組み込み関数。404エラーページを表示します。
    - **入力**: なし。
    - **出力**: なし（エラーページ遷移）。

- **`redirect(url)`**:
    - **役割**: 指定されたURLへリダイレクトします。
    - **入力**: リダイレクト先のURL文字列。
    - **出力**: なし（リダイレクト実行）。

- **`format(date, formatString, options)`**:
    - **役割**: `date-fns` ライブラリの関数。日付を指定されたフォーマット文字列とロケール（`ja`）で整形します。
    - **入力**: Dateオブジェクト, フォーマット文字列, オプションオブジェクト（`locale`）。
    - **出力**: 整形された日付文字列。

- **`hasRole(userRole, requiredRole)`**:
    - **役割**: ユーザーのロールが指定されたロール以上であるかを判定するヘルパー関数。
    - **入力**: ユーザーのロール (`Role`)、要求されるロール (`Role`)。
    - **出力**: boolean（判定結果）。

- **`MarkReadTrigger`**:
    - **役割**: ページロード時に「お知らせ」を既読にするためのトリガーコンポーネント（クライアントコンポーネント）。
    - **入力**: `id` (お知らせID)。
    - **出力**: なし（内部で既読処理を実行）。

- **`DeleteAnnouncementButton`**:
    - **役割**: お知らせを削除するためのボタンコンポーネント（クライアントコンポーネント）。
    - **入力**: `id` (お知らせID)。
    - **出力**: ボタンUI。

- **`EditAnnouncementDialog`**:
    - **役割**: お知らせを編集するためのダイアログコンポーネント（クライアントコンポーネント）。
    - **入力**: `announcement` (編集対象のお知らせデータ)。
    - **出力**: ボタンUI（クリックでダイアログ表示）。

- **`LinkifiedText`**:
    - **役割**: テキスト中のURLを自動的にリンク化するコンポーネント（クライアントコンポーネント）。
    - **入力**: `content` (表示するテキスト)。
    - **出力**: リンク化されたテキストを含むJSX。

- **`ReadStats`**:
    - **役割**: お知らせの閲覧状況（総ユーザー数、既読ユーザー数など）を表示するコンポーネント（クライアントコンポーネント）。
    - **入力**: `targetUsers`, `readRecords`, `teamId`。
    - **出力**: 閲覧状況の統計情報UI。

## 5. データモデル・依存関係

- **利用しているSupabaseテーブル**:
    - `announcements`: お知らせ情報本体。
    - `teams`: 所属チーム情報（`name`, `id`, `owner_id`）。
    - `team_admins`: チーム管理者のロール情報。
    - `profiles`: ユーザープロフィール情報（`id`, `name`, `email`, `avatar_url`）。
    - `members`: チームメンバー情報（`family_id`, `team_id`, `status`）。
    - `family_users`: 家族IDとユーザーIDの紐付け。
    - `announcement_reads`: お知らせの既読記録。

- **インポートしている主要ライブラリ**:
    - `next/navigation`: `notFound`, `redirect` (ルーティング制御)。
    - `@supabase/supabase-js`: Supabaseクライアント。
    - `react` / `next/react`: Reactコンポーネント。
    - `date-fns`: 日付フォーマット (`format`, `ja` ロケール)。
    - `lucide-react`: アイコン (`ArrowLeft`, `CalendarClock`, `AlertCircle`)。
    - `@/components/ui/*`: shadcn/uiのUIコンポーネント。
    - `@[/utils/supabase/server]`: サーバーサイドSupabaseクライアント生成ユーティリティ。
    - `@[/lib/permissions]`: ロールベースの権限チェックヘルパー。
    - `@[/types/supabase]`: Supabaseの型定義。

- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    - `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（管理用APIアクセス）。

## 6. セキュリティ・パフォーマンス上の注意点

- **認証・認可**:
    - ユーザーがログインしていることを確認し、未ログインの場合は `/login` へリダイレクトしています。
    - `hasRole` 関数やロール判定ロジックにより、管理者権限がないと編集・削除・予約済みお知らせの閲覧ができないように制御しています。
- **データ取得**:
    - サーバーコンポーネント内で `async/await` を使用してデータを取得しており、クライアントサイドでのJavaScript実行に依存しないため、初期ロードパフォーマンスが高いです。
    - 必要なデータのみを選択的に取得するように `select` を使用しています。
    - `createSupabaseClient` で `auth: { persistSession: false }` を指定し、サービスロールキー使用時のセッション永続化を防いでいます。
- **機密情報**:
    - `SUPABASE_SERVICE_ROLE_KEY` はクライアントサイドに公開されないように、サーバーコンポーネント内で適切に管理されています。
- **サニタイズ**:
    - `LinkifiedText` コンポーネントでURLをリンク化する際は、XSS攻撃を防ぐために適切なサニタイズ処理が期待されます（実装依存）。
- **エラーハンドリング**:
    - 存在しないIDのお知らせにアクセスした場合や、認証・認可に失敗した場合は、`notFound()` や `redirect()` を使用して、ユーザーに適切なフィードバック（404ページやログインページ）を提供しています。
- **パフォーマンス**:
    - 閲覧統計 (`ReadStats`) のためのユーザーや既読データの収集は、サーバーサイドで行われ、データ量が多くなるとパフォーマンスに影響を与える可能性があります。必要に応じて、インデックスの最適化や、より効率的なデータ集計方法（例: Supabase Functionsの活用）を検討してください。
    - ページネーションや遅延読み込みは、この詳細ページでは直接適用されていませんが、関連する一覧ページなどでは考慮が必要です。
```