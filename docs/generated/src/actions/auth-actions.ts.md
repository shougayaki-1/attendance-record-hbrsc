```markdown
---
source_hash: 2c58696af4d680c64c90b8762f86e3f6
---

# auth-actions.ts の解説

## 1. 概要
このファイルは、Next.jsアプリケーションにおける認証関連のサーバーアクションを定義しています。ユーザーのログイン、新規登録、ログアウト、パスワードリセット、プロフィール更新といった、ユーザーアカウント操作のバックエンドロジックを担います。

## 2. 設計意図と役割
`auth-actions.ts` は、Next.jsのApp Routerにおけるサーバーアクションのパターンに従い、クライアントサイドのフォーム操作から直接呼び出されるサーバーサイドのロジックを提供します。これにより、APIルートを別途作成する手間を省き、認証フローをシンプルかつ効率的に実装できます。Supabaseをバックエンドとして利用し、認証・認可・データベース操作を行います。Zodによるスキーマバリデーションを導入し、入力データの安全性を確保しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Client-side Action Call] --> B{createClient};
    B --> C[Auth Function Execution];
    C --> D{Supabase Auth API};
    D --> E{Data Validation (Zod)};
    E --> F[Database Operations (Supabase)];
    F --> G[Cache Invalidation (revalidatePath)];
    G --> H[Response to Client];
    
    subgraph Authentication Flows
        C -- loginWithGoogle --> D_GG[Google OAuth Sign-in];
        C -- login --> D_LI[Email/Password Sign-in];
        C -- signup --> D_SU[Email/Password Sign-up];
        C -- signOut --> D_SO[Sign out];
        C -- forgotPassword --> D_FP[Reset Password Email];
        C -- updatePassword --> D_UP[Update User Password];
        C -- updateEmail --> D_UE[Update User Email];
        C -- updateProfile --> F_PRO[Upsert User Profile];
    end

    D_GG --> I[Redirect to Google];
    D_LI --> J{Success/Error Response};
    D_SU --> K{Success/Error Response};
    D_SO --> L[Redirect to Login];
    D_FP --> M{Success/Error Response};
    D_UP --> N{Success/Error Response};
    D_UE --> O{Success/Error Response};
    F_PRO --> P{Success/Error Response};
    J --> H; K --> H; M --> H; N --> H; O --> H; P --> H;
```

## 4. 主要な関数・コンポーネント

- **`loginWithGoogle(formData: FormData)`**:
    - **役割**: Supabase Auth を利用して Google OAuth によるログインフローを開始します。
    - **入力**: `formData` - `next` パラメータ（ログイン後のリダイレクト先）を含む。
    - **出力**: なし。認証フローに失敗した場合は `/login` にエラーリダイレクト、成功した場合は Google の認証ページへリダイレクトします。

- **`login(formData: FormData)`**:
    - **役割**: フォームからの入力値（メールアドレス、パスワード）を用いて、Supabase Auth でメールアドレスとパスワードによるログインを行います。
    - **入力**: `formData` - `email` と `password` を含む。
    - **出力**: `Promise<ActionResponse>` - 成功時は `{ success: true }`、失敗時は `{ error: string }` または `{ fieldErrors: Record<string, string[]> }` を返します。

- **`signup(formData: FormData)`**:
    - **役割**: フォームからの入力値（メールアドレス、パスワード）を用いて、Supabase Auth で新規ユーザー登録を行います。
    - **入力**: `formData` - `email` と `password` を含む。
    - **出力**: `Promise<ActionResponse>` - 成功時は `{ success: true }`、失敗時は `{ error: string }` または `{ fieldErrors: Record<string, string[]> }` を返します。

- **`signOut()`**:
    - **役割**: Supabase Auth で現在のユーザーをログアウトさせます。
    - **入力**: なし。
    - **出力**: なし。ログアウト後、`/login` へリダイレクトします。

- **`forgotPassword(formData: FormData)`**:
    - **役割**: フォームからの入力値（メールアドレス）を用いて、パスワードリセット用のメールを送信します。
    - **入力**: `formData` - `email` を含む。
    - **出力**: `Promise<ActionResponse>` - 成功時は `{ success: true }`、失敗時は `{ error: string }` または `{ fieldErrors: Record<string, string[]> }` を返します。

- **`updatePassword(formData: FormData)`**:
    - **役割**: フォームからの入力値（新しいパスワード）を用いて、現在のユーザーのパスワードを更新します。
    - **入力**: `formData` - `password` を含む。
    - **出力**: `Promise<ActionResponse>` - 成功時は `{ success: true }`、失敗時は `{ error: string }` または `{ fieldErrors: Record<string, string[]> }` を返します。

- **`updateEmail(formData: FormData)`**:
    - **役割**: フォームからの入力値（新しいメールアドレス）を用いて、現在のユーザーのメールアドレスを更新します。
    - **入力**: `formData` - `email` を含む。
    - **出力**: `Promise<ActionResponse>` - 成功時は `{ success: true }`、失敗時は `{ error: string }` または `{ fieldErrors: Record<string, string[]> }` を返します。

- **`updateProfile(formData: FormData)`**:
    - **役割**: フォームからの入力値（名前、アバターURL）を用いて、ユーザーのプロフィール情報を Supabase の `profiles` テーブルに更新します。古いアバター画像があれば削除します。
    - **入力**: `formData` - `name` と `avatarUrl` を含む。
    - **出力**: `Promise<ActionResponse>` - 成功時は `{ success: true }`、失敗時は `{ error: string }` または `{ fieldErrors: Record<string, string[]> }` を返します。

- **`ActionResponse` (Type)**:
    - **役割**: サーバーアクションの実行結果を表す型定義。`success` (boolean), `error` (string), `fieldErrors` (Record<string, string[]>) のいずれか（または複数）を持ちます。

- **`getBaseUrl()`**:
    - **役割**: アプリケーションのベースURLを環境変数から取得または生成します。認証コールバックURLの構築などに使用されます。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `profiles`: ユーザーのプロフィール情報（`id`, `email`, `name`, `avatar_url` など）を格納。
- **インポートしている主要ライブラリ**:
    - `next/navigation` (`redirect`, `revalidatePath`): Next.js のルーティングおよびキャッシュ管理機能。
    - `next/cache` (`revalidatePath`): キャッシュの無効化。
    - `@/utils/supabase/server`: Supabase クライアントのサーバーサイドインスタンスを取得。
    - `@/lib/schemas`: Zod による入力データバリデーションスキーマ。
- **依存している環境変数**:
    - `NEXT_PUBLIC_BASE_URL`: アプリケーションの公開URL。
    - `VERCEL_URL`: Vercel デプロイメント時のURL（`NEXT_PUBLIC_BASE_URL` が未設定の場合に使用）。

## 6. セキュリティ・パフォーマンス上の注意点
- **入力値のバリデーション**: `zod` を使用して、全てのフォーム入力値はサーバーサイドで厳格にバリデーションされています。これにより、不正なデータや予期せぬ入力による脆弱性を防ぎます。
- **Supabase RLS (Row Level Security)**: `supabase.auth.getUser()` を使用して認証済みユーザーの情報を取得し、`profiles` テーブルへの操作（`upsert`）に `eq("id", user.id)` を指定することで、ユーザーが自身のプロフィールのみを更新できるように制限しています。Supabase の RLS ポリシーも適切に設定されていることが前提となります。
- **アバター画像のクリーンアップ**: `updateProfile` 関数では、新しいアバターがアップロードされた際に、古いアバター画像を `supabase.storage` から削除する処理が含まれています。これにより、ストレージ容量の無駄遣いを防ぎ、パフォーマンスとコスト効率を向上させています。
- **キャッシュ戦略**: ユーザー情報が更新された場合（例: パスワード更新、プロフィール更新）、`revalidatePath("/", "layout")` または `revalidatePath("/profile")` を呼び出して、関連するページのキャッシュを無効化しています。これにより、ユーザーは常に最新の情報を閲覧できるようになります。
- **認証コールバックURL**: `loginWithGoogle` および `signup`、`forgotPassword` 関数では、`redirectTo` オプションに絶対パスを指定し、`next` パラメータなどを安全に引き渡すことで、意図しないリダイレクトやオープンリダイレクト脆弱性を防いでいます。
- **レートリミット**: Supabase の認証エンドポイントには、デフォルトでレートリミットが設定されている可能性があります。過度なリクエストはブロックされる可能性があるため、クライアントサイドでの不用意な連続リクエストは避けるべきです。
```