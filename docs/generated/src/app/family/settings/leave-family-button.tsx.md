```markdown
---
source_hash: c358bb54cf730dc15be14f91cdbd49cb
---

# src/app/family/settings/leave-family-button.tsx の解説

## 1. 概要
このコンポーネントは、ユーザーが所属している家族グループから脱退するためのボタンと確認ダイアログを提供します。脱退操作は非同期で行われ、成功・失敗に応じてユーザーに通知されます。

## 2. 設計意図と役割
ユーザーが家族グループから任意に脱退できる機能を提供するために実装されました。`"use client"` ディレクティブによりクライアントサイドコンポーネントとして動作し、`useState` によるローディング状態の管理、`next/navigation` によるページリフレッシュ、`sonner` によるトースト通知、そして `lucide-react` のアイコンを利用して、直感的で分かりやすいユーザー体験を提供します。`AlertDialog` コンポーネントは、意図しない脱退を防ぐための確認ステップとして機能します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[LeaveFamilyButton コンポーネント] --> B{AlertDialogTrigger};
    B --> C[Button: この家族から脱退する];
    C --> D{AlertDialog};
    D --> E[AlertDialogTrigger];
    E --> F[AlertDialogContent];
    F --> G[AlertDialogHeader];
    G --> H[AlertDialogTitle: 本当に脱退しますか？];
    G --> I[AlertDialogDescription];
    F --> J[AlertDialogFooter];
    J --> K[AlertDialogCancel];
    J --> L[AlertDialogAction];
    L --> M{handleLeave 関数};
    M --> N[setIsPending(true)];
    M --> O[leaveFamilyAction 実行];
    O --> P{API 応答};
    P -- error --> Q[toast.error];
    P -- success --> R[toast.success];
    P -- success --> S[router.refresh];
    O -- try-catch --> T[catch (e)];
    T --> U[toast.error("エラーが発生しました")];
    M --> V[setIsPending(false)];
    N --> V;
    R --> V;
    S --> V;
    U --> V;
```

## 4. 主要な関数・コンポーネント
- **`LeaveFamilyButton`**:
    - **役割**: 家族グループからの脱退をトリガーするUIコンポーネント。ローディング状態 (`isPending`) を管理し、確認ダイアログを表示する。
    - **入出力**:
        - **入力**: なし
        - **出力**: JSX 要素 (Button, AlertDialog)
- **`useState(false)`**:
    - **役割**: 脱退処理中のローディング状態を管理するためのReactフック。
    - **入出力**:
        - **入力**: 初期値 `false`
        - **出力**: `isPending` (現在の状態)、`setIsPending` (状態更新関数)
- **`useRouter()`**:
    - **役割**: Next.js のルーターインスタンスを取得し、ページのリフレッシュ (`router.refresh()`) を行う。
    - **入出力**:
        - **入力**: なし
        - **出力**: `router` オブジェクト
- **`handleLeave`**:
    - **役割**: 家族グループからの脱退処理を実行する非同期関数。API呼び出し、ローディング状態の管理、結果に応じたトースト通知、ページリフレッシュを行う。
    - **入出力**:
        - **入力**: なし
        - **出力**: Promise (非同期処理の結果)
- **`leaveFamilyAction()`**:
    - **役割**: サーバーサイドで家族グループからの脱退処理を実行するアクション関数 (インポート元: `@/actions/family-actions`)。
    - **入出力**:
        - **入力**: なし (コンテキストからユーザー情報などを取得)
        - **出力**: `res.error` (エラーメッセージ) または `undefined` (成功時)
- **`toast.error()` / `toast.success()`**:
    - **役割**: `sonner` ライブラリを使用して、ユーザーに操作の結果を通知する。
    - **入出力**:
        - **入力**: 通知メッセージ (文字列)
        - **出力**: なし (UI上に通知を表示)
- **`AlertDialog` / `AlertDialogTrigger` / `AlertDialogContent` / `AlertDialogHeader` / `AlertDialogTitle` / `AlertDialogDescription` / `AlertDialogFooter` / `AlertDialogAction` / `AlertDialogCancel`**:
    - **役割**: `@/components/ui/alert-dialog` からインポートされた、確認ダイアログを構成するUIコンポーネント群。
    - **入出力**:
        - **入力**: 各コンポーネントのプロパティ (className, onClick, disabled など)
        - **出力**: UI要素

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - 明示的なテーブル名の記載はありませんが、`leaveFamilyAction` が家族グループのメンバーシップ情報を操作すると推測されます。
- **インポートしている主要ライブラリ**:
    - `react`: `useState`
    - `next/navigation`: `useRouter`
    - `lucide-react`: `LogOut`, `Loader2`, `AlertTriangle`
    - `sonner`: `toast`
    - `@/components/ui/button`: `Button` コンポーネント
    - `@/components/ui/alert-dialog`: `AlertDialog` 関連コンポーネント
    - `@/actions/family-actions`: `leaveFamilyAction`
- **依存している環境変数**:
    - 明示的な環境変数の依存はありません。

## 6. セキュリティ・パフォーマンス上の注意点
- **脱退処理の冪等性**: `leaveFamilyAction` は、同一ユーザーが複数回脱退アクションを実行しても、意図しない副作用が発生しないように設計されている必要があります。
- **ユーザー認証・認可**: `leaveFamilyAction` 内で、実行ユーザーが家族グループに所属しており、脱退権限があるかどうかの確認が必須です。
- **UI の応答性**: `isPending` state を使用してボタンの無効化とローディングスピナー表示を行うことで、UI の応答性とユーザーへのフィードバックを向上させています。
- **エラーハンドリング**: `try...catch` ブロックと `toast` によるエラー通知により、予期せぬエラー発生時にもユーザーに状況を伝え、混乱を防ぎます。
- **SPA における状態管理**: `router.refresh()` は、サーバーコンポーネントから取得したデータを最新の状態に保つために重要です。クライアントサイドでの状態管理とサーバーサイドのデータ同期に注意が必要です。
```