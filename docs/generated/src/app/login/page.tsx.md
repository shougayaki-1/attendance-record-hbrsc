```markdown
---
source_hash: 4502af376af7f6a7acd69ee45e67f7b3
---

# login/page.tsx の解説

## 1. 概要
このページは、ユーザーがアプリケーションにログインまたは新規登録するためのインターフェースを提供します。
Googleアカウントでのログインや、パスワードリセット機能も備えています。
ユーザー認証プロセス全体を管理し、アプリケーションへの安全なアクセスを可能にします。

## 2. 設計意図と役割
`src/app/login/page.tsx` は、Next.js App Router を利用した認証エンドポイントとして機能します。
ユーザーエクスペリエンスを向上させるため、以下の要素を統合しています。

*   **状態管理**: React の `useState` と `useEffect` を使用し、UIの状態（ローディング、パスワード表示、エラーメッセージなど）を管理します。
*   **UIコンポーネント**: Shadcn/ui の `Card`, `Input`, `Button`, `Dialog` などを活用し、一貫性のあるモダンなUIを提供します。
*   **サーバーアクション連携**: `actions/auth-actions` で定義されたサーバーアクション (`login`, `signup`, `loginWithGoogle`, `forgotPassword`) を呼び出し、認証処理をサーバーサイドで実行します。これにより、APIルートの作成が不要になり、クライアントサイドとサーバーサイドのコードをより密接に連携させることができます。
*   **ルーティング**: `next/navigation` の `useRouter` を使用して、ログイン成功時やエラー発生時の画面遷移を制御します。
*   **状態保持**: `useSearchParams` を利用して、URLパラメータ（例: Googleログイン時のリダイレクト先、認証エラーメッセージ）を検知し、それに応じたUI表示や処理を行います。
*   **アクセシビリティとUX**: `Suspense` を使用して、Googleログインボタンのような非同期で読み込まれるコンポーネントのローディング状態を管理し、ユーザー体験を損なわないように配慮しています。
*   **コード分割と再利用性**: `GoogleLoginForm` コンポーネントを分離し、`useSearchParams` が利用可能になるようにすることで、コードの可読性と再利用性を向上させています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ユーザーが /login にアクセス] --> B{Suspense: LoginParamsHandler};
    B --> C{useEffect: URLパラメータ確認};
    C --> D{エラー/メッセージがあればToast表示};
    D --> E[router.replace('/login')];
    C --> F[nullを返す];

    A --> G[Cardコンポーネント表示];
    G --> H{Suspense: GoogleLoginForm};
    H --> I[GoogleLoginForm コンポーネント];
    I --> J[form action={loginWithGoogle}];
    J --> K[Googleログインボタン];

    G --> L[ログイン/新規登録フォーム];
    L --> M{Email/Password Input};
    M --> N[Label/Input/FormError];
    M --> O[Password Input with Toggle Eye Icon];
    O --> P[Dialog: パスワードリセット];
    P --> Q[DialogContent/form action={forgotPassword}];

    L --> R[Button: ログイン];
    R --> S[formAction={handleAuth(fd, 'login')}];
    L --> T[Button: 新規登録];
    T --> U[formAction={handleAuth(fd, 'signup')}];

    S --> V[handleAuth関数 (login)];
    U --> W[handleAuth関数 (signup)];
    Q --> X[handleReset関数];

    V -- 認証成功 --> Y[toast.success];
    Y --> Z[router.push('/')];
    Z --> AA[router.refresh()];

    W -- 登録完了 --> AB[toast.success];

    X -- メール送信成功 --> AC[toast.success];
    AC --> AD[setIsResetOpen(false)];

    V -- エラー --> AE[toast.error/setErrors];
    W -- エラー --> AE;
    X -- エラー --> AF[toast.error];

    L --> AG[Link: 利用規約/プライバシーポリシー];
```

## 4. 主要な関数・コンポーネント
- **`LoginParamsHandler`**:
    - **役割**: URLパラメータ（`error`, `message`）を監視し、認証プロセスで発生したエラーや成功メッセージを`toast`で表示します。表示後、URLをクリーンアップするために`/login`へリダイレクトします。
    - **入出力**:
        - **入力**: `useSearchParams()` から取得したURLパラメータ。
        - **出力**: 画面に表示される`toast`通知、およびURLの再設定。

- **`GoogleLoginForm`**:
    - **役割**: Googleログインボタンを表示し、クリック時にGoogle認証フローを開始するフォームをラップします。
    - **入出力**:
        - **入力**: `useSearchParams()` から取得した`next`パラメータ（リダイレクト先）。
        - **出力**: Googleログインボタンを含むHTMLフォーム。`action`属性に`loginWithGoogle`サーバーアクションを指定。

- **`LoginPage` (Default Export)**:
    - **役割**: ログイン、新規登録、パスワードリセットのUI全体を管理するメインコンポーネントです。
    - **主要な内部関数**:
        - **`handleAuth(formData: FormData, type: 'login' | 'signup')`**:
            - **役割**: フォーム送信時に呼ばれ、`login`または`signup`サーバーアクションを実行します。ローディング状態の管理、エラーハンドリング、成功時のトースト表示とリダイレクトを行います。
            - **入力**: `FormData`オブジェクト、認証タイプ（`'login'`または`'signup'`）。
            - **出力**: サーバーアクションの結果に基づいた`toast`通知、エラー状態の更新、または成功時の画面遷移。
        - **`handleReset(formData: FormData)`**:
            - **役割**: パスワードリセットフォーム送信時に呼ばれ、`forgotPassword`サーバーアクションを実行します。エラーハンドリングと成功時のトースト表示、ダイアログクローズを行います。
            - **入力**: `FormData`オブジェクト（メールアドレス）。
            - **出力**: サーバーアクションの結果に基づいた`toast`通知、またはダイアログ状態の更新。
    - **状態変数**:
        - `isLoading`: フォーム送信中のローディング状態。
        - `isResetOpen`: パスワードリセットダイアログの開閉状態。
        - `showPassword`: パスワード入力フィールドの表示/非表示状態。
        - `errors`: フォームフィールドごとのエラーメッセージ。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - 記載されたコードからは直接Supabaseテーブルへのアクセスは確認できませんが、`actions/auth-actions`内でSupabase Authクライアントや関連するデータベース操作が行われていると推測されます。具体的には、`users`テーブルや`auth.users`ビューなどが関連する可能性があります。

- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useEffect`, `Suspense`
    - `next/navigation`: `useRouter`, `useSearchParams`
    - `lucide-react`: `Loader2`, `Eye`, `EyeOff` (アイコンコンポーネント)
    - `sonner`: `toast` (通知ライブラリ)
    - `@/actions/auth-actions`: カスタム認証サーバーアクション
    - `@/components/ui/*`: Shadcn/ui のコンポーネント群 (Button, Input, Card, Dialog, Label)
    - `clsx` (または `tailwind-merge` 相当): `cn` 関数（ユーティリティクラスの結合用）

- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (またはそれに類するもの): `actions/auth-actions` 内でSupabaseクライアントを初期化するために使用されると推測されます。

## 6. セキュリティ・パフォーマンス上の注意点
- **入力バリデーション**:
    - クライアントサイドでの基本的な入力バリデーション (`required`) は行われていますが、**サーバーサイドでの厳格なバリデーションは必須**です。`actions/auth-actions` にて、メールアドレスのフォーマット、パスワードの強度、不正な入力のサニタイズが徹底されていることを確認してください。
- **パスワードの取り扱い**:
    - クライアントサイドでは、パスワードは `type="password"` で隠蔽され、`showPassword` フラグによって表示/非表示が切り替えられます。HTTPS通信が必須であり、ブラウザのパスワードマネージャー機能に依存する部分もあります。
    - サーバーアクション (`login`, `signup`, `forgotPassword`) 内で、パスワードのハッシュ化・検証が安全に行われていることが重要です。
- **CSRF対策**:
    - サーバーアクションはデフォルトでCSRF保護を提供しますが、フォーム送信時に `_csrf` トークンが正しく処理されているか確認することが望ましいです。
- **レートリトリーミング**:
    - ログイン試行、パスワードリセット要求に対するレートリミットを設定し、ブルートフォース攻撃やアカウント乗っ取り攻撃を防ぐ必要があります。これは `actions/auth-actions` またはミドルウェアレベルで実装されるべきです。
- **Google OAuth Redirect URI**:
    - Google Cloud Console に登録されているリダイレクトURIと、アプリケーションが使用するリダイレクトURIが一致していることを確認してください。
- **パフォーマンス**:
    - `Suspense` を利用してGoogleログインボタンのローディング状態を管理し、UIのブロッキングを防いでいます。
    - URLパラメータの処理に `setTimeout(..., 0)` を使用していますが、これはUIのレンダリング完了後にToastを表示するための一般的な手法です。
    - サーバーアクションへの依存は、APIルートのオーバーヘッドを削減し、パフォーマンス向上に寄与する可能性があります。
```