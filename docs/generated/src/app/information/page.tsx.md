```markdown
---
source_hash: 979434c7ac2039a2466ac23dc613873f
---

# src/app/information/page.tsx の解説

## 1. 概要
このファイルは、ログイン済みのユーザーに対して、チームからのお知らせ一覧を表示するページを定義します。
ユーザー認証を行い、認証されていなければログインページへリダイレクトします。
お知らせの表示は、ページネーションを考慮したコンポーネントに委譲されます。

## 2. 設計意図と役割
この `page.tsx` ファイルは、Next.js App Router における「情報（お知らせ）一覧」ページのルートハンドラとして機能します。
主な役割は以下の通りです。

*   **認証**: Supabase Auth を利用してユーザー認証を行い、未認証ユーザーのアクセスを制限します。
*   **データ取得準備**: URLパラメータ（`page`, `per_page`）を解釈し、お知らせリスト表示コンポーネントに渡すための初期設定を行います。
*   **UI構築**: ページタイトル、説明文、そして非同期処理を伴うお知らせリスト表示コンポーネント（`AnnouncementsListContainer`）をレンダリングします。
*   **パフォーマンス**: `Suspense` コンポーネントを使用し、お知らせリストのロード中にローディングスケルトン（`DashboardListSkeleton`）を表示することで、UIの応答性を向上させます。

**使用技術スタックの意図:**

*   **Next.js App Router**: サーバーサイドレンダリング（SSR）とクライアントサイドレンダリング（CSR）を柔軟に組み合わせ、パフォーマンスと開発効率を高めるため。
*   **Supabase**: 認証、データベース、APIエンドポイントのバックエンドとして利用し、迅速な開発とスケーラビリティを確保するため。
*   **React Server Components**: サーバーサイドで認証処理や初期データ取得を行うことで、クライアントサイドのJavaScriptバンドルサイズを削減し、初期ロードパフォーマンスを最適化するため。
*   **Tailwind CSS**: ユーティリティファーストなCSSフレームワークを利用し、一貫性のあるデザインを迅速に実装するため。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Start: InformationListPage] --> B{Authentication Check};
    B -- Authenticated --> C{Parse Search Params};
    B -- Not Authenticated --> D[Redirect to /login];
    C --> E[Render Page Container];
    E --> F[Page Title/Description];
    E --> G{Suspense Boundary};
    G --> H[DashboardListSkeleton (Fallback)];
    G --> I[AnnouncementsListContainer];
    I -- Receives page and per_page --> J[Fetch and Display Announcements];
```

## 4. 主要な関数・コンポーネント

*   **`InformationListPage` (async function)**:
    *   **役割**: お知らせ一覧ページのメインコンポーネント。サーバーコンポーネントとして動作し、認証、URLパラメータの解析、およびUIのレンダリングを行います。
    *   **入力**:
        *   `searchParams`: `Promise<{ [key: string]: string | string[] | undefined }>` - URLのクエリパラメータ。`page`と`per_page`が含まれることを期待します。
    *   **出力**: JSX要素 - お知らせ一覧ページ全体。
    *   **内部処理**:
        1.  Supabaseクライアントを初期化。
        2.  `supabase.auth.getUser()`で現在のユーザー情報を取得。
        3.  ユーザーが存在しない場合、`/login`へリダイレクト。
        4.  `searchParams`をawaitして実際のパラメータを取得。
        5.  `page`と`per_page`パラメータを数値型に変換（デフォルト値は1と10）。
        6.  ページタイトル、説明文、および`Suspense`でラップされた`AnnouncementsListContainer`をレンダリング。

*   **`Suspense`**:
    *   **役割**: 非同期コンポーネント（`AnnouncementsListContainer`）のロード中に、フォールバックUI（`DashboardListSkeleton`）を表示するためのReactの機能。
    *   **入力**:
        *   `fallback`: `React.ReactNode` - ロード中に表示されるコンポーネント。
        *   `children`: `React.ReactNode` - 非同期コンポーネント。
    *   **出力**: `React.ReactNode`。

*   **`DashboardListSkeleton`**:
    *   **役割**: `AnnouncementsListContainer`のロード中に表示されるローディングスケルトンUIコンポーネント。
    *   **入力**: なし（propsは定義されていません）。
    *   **出力**: JSX要素 - プレースホルダーUI。

*   **`AnnouncementsListContainer`**:
    *   **役割**: 実際のお知らせデータを取得し、リスト形式で表示するコンポーネント（このファイルではインポートのみ）。
    *   **入力**: `page` (number), `per_page` (number) - ページネーション情報。
    *   **出力**: JSX要素 - お知らせリスト。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   `auth.users`: ユーザー認証情報。
    *   （推測）`announcements` またはそれに類するテーブル: お知らせデータを格納していると想定されます（`AnnouncementsListContainer`が内部で利用）。

*   **インポートしている主要ライブラリ**:
    *   `next/navigation` (redirect): ナビゲーション操作。
    *   `react` (Suspense): 非同期処理のフォールバックUI管理。
    *   `@supabase/supabase-js` (createClient): Supabaseクライアント。
    *   `@/utils/supabase/server`: Supabaseクライアントのサーバーサイド初期化ユーティリティ。
    *   `@/components/skeletons`: ローディングスケルトンコンポーネント。
    *   `@/app/_components/announcements-list-container`: お知らせリスト表示コンテナコンポーネント。

*   **依存している環境変数**:
    *   SupabaseのURLと anon key (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) が、`createClient` ユーティリティ内で利用されていると想定されます。

## 6. セキュリティ・パフォーマンス上の注意点

*   **認証**:
    *   ユーザー認証はサーバーサイドで行われています。`!user` のチェックにより、認証されていないアクセスは即座にログインページにリダイレクトされるため、未認証ユーザーがコンテンツにアクセスすることはできません。
    *   Supabase RLS (Row Level Security) が設定されている場合、取得するお知らせデータに対するアクセス制御がデータベースレベルで実施されていることを確認してください。

*   **パフォーマンス**:
    *   **SSR**: ユーザー認証とURLパラメータの解析がサーバーサイドで行われるため、初期ロードのパフォーマンスが向上します。
    *   **Suspense + Fallback**: `Suspense` を使用して、データ取得に時間のかかる `AnnouncementsListContainer` のローディング中に `DashboardListSkeleton` を表示することで、ユーザーエクスペリエンスが向上します。
    *   **データ取得**: `AnnouncementsListContainer` 内で、取得するデータ件数 (`per_page`) を適切に管理し、過剰なデータ取得を防ぐことが重要です。また、Supabaseのクエリ最適化（インデックスなど）もパフォーマンスに影響します。
    *   **キャッシュ**: Next.js App Router のデフォルトのデータキャッシュ戦略を理解し、必要に応じて `cache`、`revalidate` オプションなどでキャッシュを制御してください。このページでは、URLパラメータ（ページネーション）によって取得データが変わるため、適切にキャッシュを無効化または再検証する必要があります。
```