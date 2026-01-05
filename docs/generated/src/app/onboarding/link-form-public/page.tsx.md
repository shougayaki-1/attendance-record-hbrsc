```markdown
---
source_hash: e0359936864b8f14ff4b996bdf5a1fea
---

# src/app/onboarding/link-form-public/page.tsx の解説

## 1. 概要
このページは、外部から送られてきた認証トークンを使用して、ユーザーのアカウントと子供のデータを紐付けるためのものです。処理中はローディング表示を行い、完了またはエラー時には適切なメッセージを表示してホーム画面へ遷移します。

## 2. 設計意図と役割
このコンポーネントは、サインアップや既存ユーザーの子供情報追加プロセスにおける、外部連携フローの一部として機能します。URLパラメータで渡される`token`を検証し、バックエンドAPI(`linkMembersByAttendanceToken`)を呼び出すことで、安全かつ効率的なメンバー連携を実現します。Next.jsの`use client`ディレクティブによりクライアントサイドでのみ実行され、`useEffect`フックで初期レンダリング時に自動的に連携処理を開始します。UIは`useState`で管理される`status`の状態に応じて動的に変化します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ページアクセス] --> B{URLにtokenパラメータが存在するか？};
    B -- No --> C[ホーム画面へリダイレクト];
    B -- Yes --> D[tokenを取得];
    D --> E[statusを"processing"に設定];
    E --> F[linkMembersByAttendanceToken(token)を呼び出し];
    F --> G{APIレスポンスは？};
    G -- Error --> H[エラーメッセージ表示 (toast.error)];
    H --> I[statusを"error"に設定];
    I --> J[4秒後にホーム画面へリダイレクト];
    G -- Success (count > 0) --> K[連携数メッセージ表示 (toast.success)];
    K --> L[statusを"success"に設定];
    L --> M[ホーム画面へリダイレクト];
    M --> N[router.refresh()];
    G -- Success (count == 0) --> O[ログインメッセージ表示 (toast.info)];
    O --> P[statusを"success"に設定];
    P --> Q[ホーム画面へリダイレクト];
    Q --> R[router.refresh()];
    F -- Exception --> S[予期せぬエラーメッセージ表示 (toast.error)];
    S --> T[statusを"error"に設定];
    T --> U[3秒後にホーム画面へリダイレクト];
```

## 4. 主要な関数・コンポーネント
- **`LinkFromPublicPage`**:
    - **役割**: `onboarding/link-form-public`ページのメインコンポーネント。URLパラメータから`token`を取得し、メンバー連携処理を実行します。処理の進捗に応じてUI表示を切り替えます。
    - **入出力**:
        - **入力**: URLパラメータ `token`
        - **出力**: UI表示 (ローディング、成功、エラー)
- **`useEffect`**:
    - **役割**: コンポーネントのマウント時（または`token`、`router`の変更時）に非同期処理`process`を実行します。
    - **入出力**:
        - **入力**: `token` (string | null), `router` (NextRouter)
        - **出力**: 内部で`process`関数を呼び出し、連携処理を実行。
- **`useRouter`**:
    - **役割**: Next.jsのルーティング機能を提供。`router.push()`で画面遷移、`router.refresh()`でサーバーコンポーネントのデータをリフレッシュします。
    - **入出力**: `router`オブジェクト
- **`useSearchParams`**:
    - **役割**: URLのクエリパラメータを取得するためのフック。
    - **入出力**: `searchParams`オブジェクト
- **`linkMembersByAttendanceToken`**:
    - **役割**: `src/actions/public-actions`で定義されているサーバーアクション。渡された`token`を使ってメンバー連携処理を実行し、結果を返します。
    - **入出力**:
        - **入力**: `token` (string)
        - **出力**: `{ error?: string; count?: number }` の形式のオブジェクト
- **`useState`**:
    - **役割**: コンポーネントの`status`（"processing", "success", "error"）を管理し、UIの動的な変更を可能にします。
    - **入出力**: `status` (string), `setStatus` (function)
- **`toast`**:
    - **役割**: `sonner`ライブラリによる通知表示。成功、情報、エラーメッセージを表示します。
    - **入出力**: `toast.success()`, `toast.info()`, `toast.error()`

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: 直接の参照はありませんが、`linkMembersByAttendanceToken`サーバーアクション内でSupabaseのデータベース操作が行われていると推測されます。（例: `members`, `users`, `attendance_records`など）
- **インポートしている主要ライブラリ**:
    - `next/navigation`: Next.jsのルーティング機能 (`useRouter`, `useSearchParams`)
    - `lucide-react`: アイコンライブラリ (`Loader2`)
    - `sonner`: 通知ライブラリ (`toast`)
- **依存している環境変数**: 特定の環境変数への直接的な依存はコード上見られませんが、`linkMembersByAttendanceToken`サーバーアクションが、Supabaseクライアントや認証関連の環境変数に依存している可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **URLパラメータの検証**: `token`パラメータの有無をチェックしていますが、トークンの有効期限や失効、改ざんされていないかの検証は、`linkMembersByAttendanceToken`サーバーアクション側で厳密に行われる必要があります。
- **クライアントサイドでの状態管理**: `status`の状態管理はクライアントサイドで行われます。認証フローの重要な部分であるため、JavaScriptが無効な環境や、ローディング中にユーザーがページを離脱した場合の考慮が必要です。
- **リダイレクトとリフレッシュ**: 連携成功後に`router.push("/")`と`router.refresh()`が実行されます。これは、トップページがサーバーサイドでレンダリングされるデータに依存している場合、最新の状態を反映させるために重要です。ただし、頻繁な`refresh`はパフォーマンスに影響を与える可能性があるため、必要最低限に留めるべきです。
- **エラーハンドリング**: `try...catch`ブロックで予期せぬエラーも捕捉し、ユーザーに通知していますが、エラー内容の詳細なログ記録や、より具体的なエラーメッセージを返すことで、デバッグやユーザーサポートを助けることができます。
- **タイムアウト処理**: エラー発生時に`setTimeout`でホーム画面へ遷移させていますが、ユーザーがエラーメッセージを読む前に画面が変わってしまう可能性があります。ユーザーがエラー内容を確認できるように、遷移までの時間を調整するか、ユーザーが明示的に遷移を促すボタンを設けることも検討できます。
```