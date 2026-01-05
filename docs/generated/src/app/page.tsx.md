```markdown
---
source_hash: 121df123d25c73fa5e0a9b03de05783f
---

# src/app/page.tsx の解説

## 1. 概要
このファイルは、アプリケーションのホーム画面（ダッシュボード）をレンダリングします。ユーザーがログインしている場合は、イベントや通知などのダッシュボードコンテンツを表示します。未ログインの場合は、ランディングページにリダイレクトされます。

## 2. 設計意図と役割
`page.tsx` はNext.jsのApp Routerにおけるルートセグメントファイルとして、`/` ルートのUIを定義します。
- **認証**: Supabase Auth を使用してユーザーの認証状態を確認し、ログインユーザーのみダッシュボードへのアクセスを許可します。
- **動的なコンテンツ表示**: ログインユーザーの状態に応じて、ランディングページまたはダッシュボードコンテンツを動的に切り替えます。
- **コンポーネント統合**: 複数のUIコンポーネント（`DashboardEvents`, `DashboardAnnouncements`, `ConnectActionDialog`）を統合し、統一されたユーザーエクスペリエンスを提供します。
- **パフォーマンス**: `Suspense` コンポーネントを使用して、データ取得中のローディング状態を管理し、UIの応答性を向上させます。
- **技術スタック**: Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase Auth/Database。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Start Page Rendering] --> B{User Logged In?};
    B -- No --> C[Render LandingPage];
    B -- Yes --> D[Get User Data from Supabase];
    D --> E[Get Family ID from family_users table];
    E --> F[Render Dashboard Layout];
    F --> G[Render H1: ホーム];
    F --> H[Render ConnectActionDialog with familyId];
    F --> I[Render Dashboard Section];
    I --> J[Suspense for DashboardEvents];
    I --> K[Suspense for DashboardAnnouncements];
    J --> L[DashboardEvents Component];
    K --> M[DashboardAnnouncements Component];
    L --> N[Display Events];
    M --> O[Display Announcements];
    H --> P[ConnectActionDialog Component];
```

## 4. 主要な関数・コンポーネント

- **`Page` (async function)**:
    - **役割**: アプリケーションのルート (`/`) に対応するReactコンポーネント。ユーザーの認証状態をチェックし、ログインしていればダッシュボードを、していなければランディングページを表示します。
    - **入力**: なし（サーバーコンポーネントとして動作）。
    - **出力**: `LandingPage` コンポーネントまたはダッシュボードUI (`h1`, `ConnectActionDialog`, `DashboardEvents`, `DashboardAnnouncements`)。
    - **内部処理**:
        - Supabaseクライアントの初期化。
        - `supabase.auth.getUser()` を呼び出し、現在のユーザー情報を取得。
        - ユーザーが存在しない場合、`LandingPage` を返却。
        - ユーザーが存在する場合、`family_users` テーブルから `family_id` を取得。
        - 取得した `family_id` を `ConnectActionDialog` コンポーネントにpropsとして渡す。
        - `Suspense` コンポーネントでラップされた `DashboardEvents` と `DashboardAnnouncements` を表示。

- **`createClient` (from "@/utils/supabase/server")**:
    - **役割**: サーバーサイドでSupabaseクライアントインスタンスを作成します。Cookieから認証情報を取得し、セキュアな接続を確立します。

- **`LandingPage` (from "@/components/landing-page")**:
    - **役割**: 未ログインユーザーに表示されるランディングページコンポーネント。

- **`Suspense` (from "react")**:
    - **役割**: 非同期処理（データフェッチなど）のローディング状態を管理し、フォールバックUIを表示します。

- **`DashboardEvents` (from "@/app/_components/dashboard-events")**:
    - **役割**: ユーザーに関連するイベント情報を表示するダッシュボードコンポーネント。

- **`DashboardAnnouncements` (from "@/app/_components/dashboard-announcements")**:
    - **役割**: ユーザーに関連するお知らせ情報を表示するダッシュボードコンポーネント。

- **`DashboardListSkeleton` (from "@/components/skeletons")**:
    - **役割**: `Suspense` のフォールバックとして表示される、リスト表示のプレースホルダー（スケルトンUI）コンポーネント。

- **`ConnectActionDialog` (from "@/components/connect-action-dialog")**:
    - **役割**: 家族招待機能など、ユーザーとの連携アクション（接続・招待など）を行うためのモーダルダイアログコンポーネント。`family_id` をpropsとして受け取ります。

## 5. データモデル・依存関係

- **利用しているSupabaseテーブル**:
    - `auth.users`: ユーザー認証情報。
    - `family_users`: ユーザーと家族IDの関連付け。`user_id` と `family_id` のカラムを持つ。

- **インポートしている主要ライブラリ**:
    - `react`: UI構築のためのコアライブラリ。
    - `next/dist/client/components/suspense`: Next.js App RouterにおけるSuspenseコンポーネント。
    - `@supabase/supabase-js`: Supabaseとの連携ライブラリ（サーバーサイド用）。

- **依存している環境変数**:
    - SupabaseのURLおよび anon key: `createClient` 関数内で使用されます。これらの値は `.env` ファイルまたは環境変数から読み込まれます。

## 6. セキュリティ・パフォーマンス上の注意点

- **RLS (Row Level Security)**: SupabaseのRLSポリシーが適切に設定されていることを確認してください。これにより、ユーザーは自身のデータのみにアクセスできるようになります。特に `family_users` テーブルへのアクセスにおいては、`user_id` に基づいたアクセス制御が重要です。
- **データフェッチの最適化**: `DashboardEvents` および `DashboardAnnouncements` コンポーネント内でのデータフェッチは、必要なデータのみを効率的に取得するように設計してください。
- **キャッシュ戦略**: Next.jsのApp Routerにおけるデータキャッシュ戦略を理解し、必要に応じて `fetch` オプション（`cache`, `revalidate`）などを活用してパフォーマンスを最適化してください。
- **CSRF対策**: `ConnectActionDialog` など、ユーザーの操作によってサーバーサイドの処理を伴う可能性があるコンポーネントでは、CSRF（Cross-Site Request Forgery）対策を講じることが推奨されます。
- **エラーハンドリング**: Supabaseからのデータ取得や認証処理で発生する可能性のあるエラーに対して、適切なエラーハンドリング（try-catchブロック、エラー表示など）を実装してください。
```