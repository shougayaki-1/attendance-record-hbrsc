---
source_hash: bbbf7e8c80205031fa70101be0999cd0
---

# src/app/teams/[id]/layout.tsx の解説

## 1. 概要
このファイルは、特定のチームに関連するページを表示するためのレイアウトを定義します。チームのヘッダー情報（アバター、名称、ID）と、チーム内でのユーザーの権限に応じたナビゲーションを表示し、その下に子ページの内容をレンダリングします。

## 2. 設計意図と役割
このコンポーネントは、Next.jsのApp Routerにおけるルートセグメントレイアウトとして機能します。`/teams/[id]` というURLパターンを持つ全てのページに共通のUI要素（ヘッダー、ナビゲーション）を提供することで、コードの再利用性を高め、一貫したユーザーエクスペリエンスを実現します。

**アーキテクチャ上の役割:**
*   **レイアウトコンポーネント:** 指定されたルートセグメントとその子セグメントに共通のUI構造を適用します。
*   **認証・認可:** Supabaseを用いてユーザーの認証状態を確認し、チームへのアクセス権限（オーナー、管理者、一般ユーザー）を判定します。
*   **データ取得:** Supabaseからチーム情報やユーザーのロール情報を取得します。
*   **UIレンダリング:** 取得したデータに基づいて、チームヘッダー、アバター、バッジ、ナビゲーションコンポーネントを動的にレンダリングします。

**使用している技術スタックの意図:**
*   **Next.js (App Router):** サーバーコンポーネントを活用し、データ取得とレンダリングを効率的に行います。
*   **Supabase:** バックエンドサービスとして、認証、データベース（teams, team_adminsテーブル）へのアクセスを提供します。
*   **React Server Components (RSC):** `async` 関数でコンポーネントを定義し、サーバーサイドでデータ取得とレンダリングを行うことで、クライアントサイドのJavaScriptバンドルサイズを削減し、パフォーマンスを向上させます。
*   **Tailwind CSS (via Shadcn/ui):** UIコンポーネント（Avatar, Badgeなど）とスタイリングのために利用されており、モダンで保守性の高いUI構築を可能にします。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: TeamLayout Component] --> B{Get Team ID from params};
    B --> C[Create Supabase Client];
    C --> D[Get Authenticated User];
    D --> E{User Exists?};
    E -- No --> F[Redirect to /login];
    E -- Yes --> G[Fetch Team Data by ID];
    G --> H{Team Exists?};
    H -- No --> I[Call notFound()];
    H -- Yes --> J[Determine User Role];
    J --> K[Fetch Team Admin Role (if not owner)];
    K --> L[Render Layout Structure];
    L --> M[Render Team Header (Avatar, Name, Category, ID)];
    L --> N[Render TeamNav Component (passing teamId, role)];
    L --> O[Render Children (page content)];
    F --> Z[End];
    I --> Z;
```

## 4. 主要な関数・コンポーネント
*   **`TeamLayout` (async function)**:
    *   **役割:** チーム関連ページのためのルートレイアウトコンポーネント。URLパラメータからチームIDを取得し、ユーザー認証、チームデータ、ユーザーのチーム内ロールを取得・設定した上で、ヘッダー、ナビゲーション、および子コンテンツをレンダリングします。
    *   **入出力:**
        *   **Input:**
            *   `children`: ReactNode - このレイアウト内にレンダリングされる子ページコンポーネント。
            *   `params`: Promise<{ id: string }> - URLから抽出されたチームIDを含むPromise。
        *   **Output:** JSX - チームレイアウト全体。
*   **`createClient()`**:
    *   **役割:** Supabaseクライアントインスタンスを作成します。サーバーサイドでSupabase APIにアクセスするために使用されます。
*   **`supabase.auth.getUser()`**:
    *   **役割:** 現在認証されているユーザーの情報を取得します。
*   **`supabase.from("teams").select("*").eq("id", id).single()`**:
    *   **役割:** 指定されたIDを持つチームの全フィールドを取得します。
*   **`supabase.from("team_admins").select("role").eq("team_id", id).eq("user_id", user.id).single()`**:
    *   **役割:** 指定されたチームおよびユーザーIDに紐づくチーム管理者のロールを取得します。
*   **`notFound()`**:
    *   **役割:** Next.jsの組み込み関数。指定されたリソースが見つからなかった場合に、404ページを表示します。
*   **`redirect('/login')`**:
    *   **役割:** Next.jsの組み込み関数。ユーザーをログインページにリダイレクトします。
*   **`TeamNav`**:
    *   **役割:** チーム固有のナビゲーションメニューを表示するコンポーネント。`teamId` と `role` を props として受け取り、表示するナビゲーション項目を制御します。
*   **UI Components (Avatar, AvatarImage, AvatarFallback, Badge)**:
    *   **役割:** チームのロゴ、名称、カテゴリ表示に使用されるShadcn/uiのコンポーネント。

## 5. データモデル・依存関係
*   **利用しているSupabaseテーブル:**
    *   `teams`: チームの基本情報（`id`, `name`, `logo_url`, `category`, `owner_id` など）を格納。
    *   `team_admins`: チーム管理者の情報とロール（`team_id`, `user_id`, `role` など）を格納。
*   **インポートしている主要ライブラリ:**
    *   `@supabase/supabase-js`: Supabaseクライアントライブラリ。
    *   `next/navigation`: `notFound`, `redirect` 関数を提供。
    *   `@/utils/supabase/server`: サーバーサイドSupabaseクライアントの作成ユーティリティ。
    *   `@/components/team-nav`: チームナビゲーションコンポーネント。
    *   `@/components/ui/*`: Shadcn/uiのUIコンポーネント。
    *   `@/lib/permissions`: `Role` 型定義。
    *   `@/lib/constants`: `ROLES` 定数。
*   **依存している環境変数:**
    *   SupabaseのURLとanon keyは、`createClient()` 関数内で環境変数 `NEXT_PUBLIC_SUPABASE_URL` および `NEXT_PUBLIC_SUPABASE_ANON_KEY` を使用して設定されていると想定されます（`@/utils/supabase/server` の実装によります）。

## 6. セキュリティ・パフォーマンス上の注意点
*   **認証:** ユーザーがログインしていることを前提としています。ログインしていない場合は `/login` へリダイレクトされます。
*   **認可:**
    *   チームオーナーは `team.owner_id` で直接判定されます。
    *   それ以外の場合、`team_admins` テーブルから `user_id` と `team_id` を使ってロールを取得します。このテーブルにレコードが存在しないユーザーは、一般ユーザー (`ROLES.GENERAL`) として扱われます。
    *   **注意点:** `team_admins` テーブルの RLS (Row Level Security) ポリシーが適切に設定されていることを確認してください。また、`team_admins` テーブルに存在しないユーザーが「管理者」ロールを偽装できないように、バックエンドでの検証が重要です。
*   **データ取得:**
    *   チームデータ (`teams` テーブル) と管理者ロール (`team_admins` テーブル) は、サーバーコンポーネント内で直接取得されます。これにより、APIルートを介さずにデータを取得でき、パフォーマンスが向上します。
    *   `params` がPromiseで渡されるため、`await params` で解決してから使用しています。
*   **キャッシュ:** Next.jsのサーバーコンポーネントはデフォルトでデータキャッシュを活用しますが、ユーザー固有の情報やロール情報など、頻繁に変わる可能性のあるデータについては、`fetch` のオプション（`cache: 'no-store'` や `next: { revalidate: 0 }`）を適切に設定して、最新のデータを取得するように考慮が必要です。現状のコードでは、Supabaseクライアントの `fetch` がデフォルトのキャッシュ設定を使用していると推測されます。
*   **パスワードなど機密情報:** このコンポーネント自体は機密情報を直接扱っていませんが、Supabaseの認証情報 (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) はクライアントサイドにも公開される可能性があるため、環境変数管理には十分注意してください。ただし、サーバーコンポーネント内での利用なので、直接的なリスクは低いです。