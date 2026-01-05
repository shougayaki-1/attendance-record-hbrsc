```markdown
source_hash: a61e774f95bef4d5ae3b96755f721a0e
---

# src/app/teams/actions.ts の解説

## 1. 概要
このファイルは、Next.jsのサーバーアクションとして、チームに関連するバックエンド処理（作成、設定更新、削除、オーナー譲渡）を担います。ユーザー認証、データバリデーション、Supabaseへのデータ永続化、キャッシュの無効化といった一連の処理を、クライアントサイドのフォーム送信から実行できるようにします。

## 2. 設計意図と役割
このファイルは、チーム管理機能におけるサーバーサイドロジックを一元管理することを目的としています。Next.jsのApp Routerにおけるサーバーアクションを利用することで、APIルートを作成せずに直接サーバーサイドの処理を実行でき、コードの簡潔化と開発効率の向上に貢献します。Supabaseをバックエンドとして利用し、認証、データベース操作、ストレージ操作を統合しています。バリデーションライブラリ `zod` を使用し、堅牢なデータ入力チェックを実現しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[クライアントからのサーバーアクション呼び出し] --> B{認証チェック};
    B -- 成功 --> C{入力データ取得・バリデーション};
    B -- 失敗 --> D[エラーレスポンス];
    C -- 成功 --> E{Supabase操作};
    C -- 失敗 --> F[バリデーションエラーレスポンス];
    E -- チーム作成 --> G[チームレコード作成];
    E -- チーム設定更新 --> H[チームレコード更新];
    E -- チーム削除 --> I[チームレコード削除];
    E -- チーム譲渡 --> J[チームオーナーID更新];
    G --> K[デフォルトグループ作成];
    K --> L[キャッシュ再検証];
    H --> L;
    I --> L;
    J --> L;
    L --> M[成功レスポンス];
    D --> N[クライアントへ返却];
    F --> N;
    M --> N;
```

## 4. 主要な関数・コンポーネント

*   **`createTeam(formData: FormData)`**:
    *   **役割**: 新しいチームを作成します。
    *   **入力**: フォームデータ (`name`, `category`)
    *   **出力**: `{ success?: boolean; error?: string; fieldErrors?: Record<string, string[]>; teamId?: string; }`
    *   **処理**: ログインユーザーの確認、フォームデータのバリデーション (`createTeamSchema`)、Supabaseの`teams`テーブルへの挿入、デフォルトグループ（選手、スタッフ）の作成、ルートキャッシュの再検証。

*   **`updateTeamConfig(formData: FormData)`**:
    *   **役割**: 既存チームの設定（名前、イベント種別設定、ロゴ、会計年度開始日、成績設定など）を更新します。
    *   **入力**: フォームデータ (`teamId`, `name`, `event_type_config`, `logo_url`, `fiscal_year_start_month`, `fiscal_year_start_day`, `grade_config`, `base_graduation_age`)
    *   **出力**: `{ success?: boolean; error?: string; fieldErrors?: Record<string, string[]>; }`
    *   **処理**: ログインユーザーの確認、フォームデータのバリデーション (`teamConfigSchema`)、チームのオーナー権限または管理者権限のチェック、Supabaseの`teams`テーブルの更新、古いロゴ画像の削除（必要に応じて）、関連パスのキャッシュ再検証。

*   **`deleteTeam(teamId: string)`**:
    *   **役割**: 指定されたチームを削除します。
    *   **入力**: `teamId` (文字列)
    *   **出力**: `{ success?: boolean; error?: string; }`
    *   **処理**: ログインユーザーの確認、チームオーナー権限のチェック、関連するストレージ画像（チームロゴ、メンバーアバター）の削除、`groups`テーブルの削除、`teams`テーブルの削除、ルートキャッシュの再検証。

*   **`transferTeamOwnership(teamId: string, newOwnerId: string)`**:
    *   **役割**: チームのオーナー権限を別のユーザーに譲渡します。
    *   **入力**: `teamId` (文字列), `newOwnerId` (文字列)
    *   **出力**: `{ success?: boolean; error?: string; }`
    *   **処理**: ログインユーザーの確認、現在のオーナー権限のチェック、新オーナーの既存管理者権限の削除、`teams`テーブルの`owner_id`更新、旧オーナーを管理者(Admin)として追加、関連パスのキャッシュ再検証。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   `teams`: チームの基本情報（名前、オーナーID、ロゴURL、会計年度設定など）を格納。
    *   `groups`: チーム内のグループ（例: 選手、スタッフ）を格納。
    *   `team_admins`: チーム管理者とそのロールを格納。
    *   `members`: チームメンバー情報（アバターURLなど）を格納。

*   **インポートしている主要ライブラリ**:
    *   `next/cache` (revalidatePath): クライアントサイドのキャッシュを無効化し、最新のデータを表示させるために使用。
    *   `next/navigation` (redirect): 認証エラー時などにリダイレクトさせるために使用（ただし、このコードでは直接的なredirectは行われていない）。
    *   `@supabase/supabase-js` (createClient): Supabaseクライアントを初期化するために使用。
    *   `zod`: データバリデーションに使用。`teamConfigSchema`、`createTeamSchema` が定義されている。
    *   `@/utils/supabase/server`: Supabaseクライアントをサーバーサイドで生成するためのユーティリティ。
    *   `@/lib/schemas`: データバリデーションスキーマ。
    *   `@/lib/constants`: 定数（例: `ROLES`）を定義。
    *   `@/types/supabase`: Supabaseの型定義。

*   **依存している環境変数**:
    *   Supabaseの接続情報 (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) は、`createClient` 関数内で使用されるため、環境変数として設定されている必要があります。

## 6. セキュリティ・パフォーマンス上の注意点

*   **認証**: 全てのサーバーアクションは `supabase.auth.getUser()` を実行し、ログインユーザーの存在を確認しています。認証されていないユーザーからの不正なリクエストを防ぎます。
*   **権限チェック**: `updateTeamConfig` および `deleteTeam`、`transferTeamOwnership` 関数では、操作対象のチームに対するユーザーの権限（オーナー、管理者）を厳密にチェックしています。
*   **データバリデーション**: `zod` を使用して、クライアントから送信されたフォームデータが期待される形式と内容であることを確認しています。これにより、不正なデータや予期しない形式のデータによるサーバーエラーやセキュリティ脆弱性を防ぎます。
*   **SQL Injection対策**: Supabaseクライアントライブラリは、クエリパラメータを適切にエスケープするため、SQL Injectionのリスクを低減します。
*   **キャッシュ戦略**: `revalidatePath` を使用して、データの変更後にキャッシュを更新しています。これにより、ユーザーは常に最新の情報を取得できますが、過度なキャッシュ無効化はパフォーマンスに影響を与える可能性があります。`layout`の再検証も行われており、ナビゲーション要素などの更新も考慮されています。
*   **エラーハンドリング**: 各操作において、Supabaseからのエラーやバリデーションエラーを捕捉し、クライアントに適切なエラーメッセージを返却しています。`console.error` によるログ出力も行われており、デバッグに役立ちます。
*   **ストレージ管理**: `deleteTeam` および `updateTeamConfig` 関数では、不要になった画像ファイルをSupabase Storageから削除する処理が含まれており、ストレージ容量の管理とコスト最適化に貢献します。古いロゴの削除処理では、正規表現でファイルパスを抽出し、安全に削除を試みています。
*   **機密情報**: Supabaseの`service_role`キーは、クライアントサイドには公開されず、サーバーサイドのみで安全に使用されるべきです。このコードでは`createClient`関数内で利用されており、意図した通りに扱われています。
```