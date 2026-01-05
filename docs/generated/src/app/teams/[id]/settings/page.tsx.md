```markdown
---
source_hash: e504f6620f1efdc758dc724aec8aaf3f
---

# settings/page.tsx の解説

## 1. 概要
このページは、特定のチームの設定画面を表示します。チームの管理者権限を持つユーザーのみがアクセスでき、イベントテンプレートなどの設定を管理できます。

## 2. 設計意図と役割
このファイルは、Next.jsのApp Routerにおけるサーバーコンポーネントとして機能します。チームの設定画面に必要なデータをSupabaseから取得し、クライアントコンポーネント (`SettingsClient`) に渡す役割を担います。これにより、初期表示時のデータ取得と認証・認可処理をサーバーサイドで行い、パフォーマンスとセキュリティを向上させています。

使用技術スタック:
- **Next.js (App Router)**: サーバーコンポーネントによるデータ取得とルーティング管理
- **Supabase**: 認証、データベース操作 (チーム情報、テンプレート、管理者情報)
- **TypeScript**: 型安全性による開発効率と保守性の向上
- **Promise.all**: 複数の非同期処理を効率的に並列実行

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: TeamSettingsPage Component] --> B{Get Team ID from params};
    B --> C[Create Supabase Client];
    C --> D[Get Authenticated User];
    D -- No User --> E[Redirect to /login];
    D -- User Exists --> F[Fetch Team Data and Templates concurrently using Promise.all];
    F --> G{Check if Team Exists};
    G -- Team Not Found --> H[Redirect to /];
    G -- Team Found --> I[Determine User Role (Owner, Admin, General)];
    I --> J{Check if User has 'admin' role};
    J -- No Admin Role --> K[Redirect to Team Dashboard];
    J -- Admin Role --> L[Process Staff Candidates from Admins Data];
    L --> M[Render SettingsClient Component];
    M --> N[End];
```

## 4. 主要な関数・コンポーネント
- **`TeamSettingsPage({ params }: { params: Promise<{ id: string }> })`**:
    - **役割**: チーム設定画面のサーバーコンポーネント。URLからチームIDを取得し、必要なデータをSupabaseから取得、認証・認可チェックを行い、クライアントコンポーネントにデータを渡す。
    - **入出力**:
        - **入力**: `params` (Promise<{ id: string }>) - URLパラメータから取得されるチームID。
        - **出力**: JSX (React Element) - `SettingsClient` コンポーネント、またはリダイレクト。

- **`createClient()`**:
    - **役割**: Supabaseクライアントインスタンスを作成します。
    - **入出力**:
        - **入力**: なし。
        - **出力**: Supabaseクライアントインスタンス。

- **`supabase.auth.getUser()`**:
    - **役割**: 現在認証されているユーザー情報を取得します。
    - **入出力**:
        - **入力**: なし。
        - **出力**: `data.user` オブジェクト。

- **`supabase.from("...").select("...").eq("...", ...).order("...", { ascending: ... })`**:
    - **役割**: Supabaseの指定されたテーブルからデータを取得します。
    - **入出力**:
        - **入力**: テーブル名、選択するカラム、フィルタ条件 (`eq`)、ソート順 (`order`)。
        - **出力**: クエリ結果オブジェクト。

- **`redirect(url)`**:
    - **役割**: 指定されたURLにユーザーをリダイレクトします。Next.js Navigation APIの一部。
    - **入出力**:
        - **入力**: リダイレクト先のURL文字列。
        - **出力**: なし (リダイレクト実行)。

- **`hasRole(userRole: Role, requiredRole: 'admin' | 'owner' | 'general')`**:
    - **役割**: ユーザーのロールが、指定されたロール以上であるかを確認します。
    - **入出力**:
        - **入力**: `userRole` (現在のユーザーのロール), `requiredRole` (要求されるロール)。
        - **出力**: Boolean (true: 権限あり, false: 権限なし)。

- **`SettingsClient`**:
    - **役割**: チーム設定画面のUIをレンダリングするクライアントコンポーネント。サーバーコンポーネントから渡されたデータを元に、インタラクティブなUIを提供する。
    - **入出力**:
        - **入力**: `team`, `eventTemplates`, `locationTemplates`, `descTemplates`, `announcementTemplates`, `userRole`, `staffCandidates`。
        - **出力**: UI要素。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`: チームの基本情報 (id, owner_id, etc.)
    - `event_templates`: イベントテンプレート
    - `location_templates`: 場所テンプレート
    - `description_templates`: 説明テンプレート
    - `announcement_templates`: お知らせテンプレート
    - `team_admins`: チーム管理者情報 (user_id, role)
    - `profiles`: ユーザープロフィール情報 (name) - `team_admins` から結合 (join) して取得

- **インポートしている主要ライブラリ**:
    - `@supabase/supabase-js`: Supabase SDK (クライアント、サーバー操作用)
    - `next/navigation`: Next.jsのナビゲーション機能 (redirect)
    - `@/utils/supabase/server`: カスタムSupabaseクライアント生成ユーティリティ
    - `@/lib/permissions`: ロールベースのアクセス制御 (hasRole, Role型)

- **依存している環境変数**:
    - SupabaseのURLと anon key (createClient関数内で参照される想定)

## 6. セキュリティ・パフォーマンス上の注意点
- **認証**: `createClient()` と `supabase.auth.getUser()` により、ユーザー認証をサーバーサイドで実施しています。認証されていないユーザーはログインページにリダイレクトされます。
- **認可**:
    - チームのオーナー、または管理者ロールを持つユーザーのみがこのページにアクセスできるように、`userRole` を判定し、`hasRole('admin')` でチェックしています。
    - 権限のないユーザーはチームダッシュボードにリダイレクトされます。
- **データ取得**:
    - `Promise.all` を使用して、複数のSupabaseクエリを並列実行することで、データ取得のボトルネックを軽減し、パフォーマンスを向上させています。
    - RLS (Row Level Security) はSupabase側で適切に設定されていることが前提となります。
- **データバリデーション**:
    - 取得した `team` データが存在しない場合はトップページにリダイレクトしています。
    - `adminsRes.data` や `profileData` の存在チェック、配列の最初の要素 (`[0]`) へのアクセスなど、Nullish coalescing (`|| []`) や Optional chaining (`?.`) を活用して、データが存在しない場合のエラーを防いでいます。
- **クライアントコンポーネントへのデータ渡し**: サーバーコンポーネントで取得したデータを `SettingsClient` にpropsとして渡すことで、クライアントサイドでの追加のデータ取得を不要にし、初期表示速度を最適化しています。
```