```markdown
---
source_hash: d1bdd5b6b4e6d19ced1732cf57891094
---

# unlink-button.tsx の解説

## 1. 概要
このコンポーネントは、家族メンバーとの連携を解除するためのUIを提供します。ユーザーが「連携解除」ボタンをクリックすると確認ダイアログが表示され、実行すると指定したメンバーとの紐付けが解除されます。

## 2. 設計意図と役割
本コンポーネントは、ファミリー設定画面において、ユーザーが意図しないメンバーとの連携を解除できないように、確認ステップを設けるために存在します。`AlertDialog`コンポーネントを用いて、ユーザーフレンドリーな確認フローを実現しています。また、アクション実行中のローディング状態や、エラー発生時のトースト通知により、ユーザー体験の向上を図っています。

使用している技術スタック:
- **React**: UIコンポーネントの作成
- **Next.js (App Router)**: `use client` ディレクティブによるクライアントサイドコンポーネントとして定義
- **Shadcn UI**: `AlertDialog`, `Button` などのUIコンポーネントを提供
- **Lucide React**: アイコン（`Unlink`, `Loader2`, `AlertTriangle`）を提供
- **Sonner**: トースト通知によるフィードバック表示

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[UnlinkButton コンポーネント] --> B{AlertDialog Trigger};
    B --> C[Button: 連携解除アイコン];
    C -- クリック --> D{AlertDialog opens};
    D --> E[AlertDialogContent];
    E --> F[AlertDialogHeader];
    F --> G[AlertDialogTitle: 連携を解除しますか？];
    F --> H[AlertDialogDescription];
    E --> I[AlertDialogFooter];
    I --> J[AlertDialogCancel: キャンセル];
    I --> K[AlertDialogAction: 解除する];
    K -- クリック --> L[handleUnlink 関数実行];
    L --> M[unlinkMemberAction API呼び出し];
    M -- 成功 --> N[toast.success];
    N --> O[AlertDialog closes];
    M -- エラー --> P[toast.error];
    L -- 予期せぬエラー --> Q[console.error];
    Q --> R[toast.error];
    M -- isPending=true --> S[Loader2 アイコン表示];
    L -- isPending=false --> T[Loader2 アイコン非表示];
```

## 4. 主要な関数・コンポーネント
- **`UnlinkButton` (React Component)**:
    - **役割**: 家族メンバーの連携を解除するためのUIボタンとダイアログを提供します。
    - **Props**:
        - `memberId`: 連携を解除するメンバーの一意なID (string)。
        - `memberName`: 連携を解除するメンバーの名前 (string)。
    - **State**:
        - `isPending` (boolean): アクション実行中かどうかを管理します。
        - `open` (boolean): 確認ダイアログが開いているかどうかを管理します。
    - **Internal Function**: `handleUnlink` (async function): 連携解除処理を実行します。`unlinkMemberAction` を呼び出し、成功・失敗に応じてトースト通知を表示し、ダイアログの状態を更新します。

- **`AlertDialog` (Shadcn UI Component)**:
    - **役割**: ユーザーに確認を促すモーダルダイアログを表示します。
    - **Props**:
        - `open`: ダイアログの表示状態を制御します。
        - `onOpenChange`: ダイアログの状態変更時にコールバックされます。

- **`Button` (Shadcn UI Component)**:
    - **役割**: 連携解除のトリガーとなるボタンです。
    - **Props**: `variant`, `size`, `className`, `title` など。

- **`unlinkMemberAction` (External Function)**:
    - **役割**: サーバーサイドで実際のメンバー連携解除処理を実行するAPIアクションです。
    - **引数**: `memberId` (string)
    - **返り値**: `{ error?: string } | undefined` (エラー発生時、エラーメッセージを含むオブジェクトを返す)

- **`toast` (Sonner Function)**:
    - **役割**: ユーザーへのフィードバック（成功、エラーメッセージ）を画面上に表示します。
    - **Functions**: `toast.success()`, `toast.error()`

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: 直接的なテーブル操作はこのファイルでは行われていませんが、`unlinkMemberAction` が内部で利用している可能性があります。（例: `family_members`, `users` など）
- **インポートしている主要ライブラリ**:
    - `react`: `useState`
    - `@/actions/family-actions`: `unlinkMemberAction`
    - `@/components/ui/button`: `Button`
    - `lucide-react`: `Unlink`, `Loader2`, `AlertTriangle`
    - `sonner`: `toast`
    - `@/components/ui/alert-dialog`: `AlertDialog`, `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogContent`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogTrigger`
- **依存している環境変数**: このコンポーネント自体は直接的な環境変数への依存はありません。

## 6. セキュリティ・パフォーマンス上の注意点
- **実行権限**: `unlinkMemberAction` が、連携解除を実行するユーザーがその権限を持っているか（例: 自身または管理権限を持つユーザーであるか）をサーバーサイドで厳密に検証する必要があります。
- **状態管理**: `isPending` フラグは、複数回の連続クリックによる意図しないアクション実行を防ぐために重要です。
- **APIレスポンスのハンドリング**: `unlinkMemberAction` から返されるエラーレスポンスを適切にハンドリングし、ユーザーに分かりやすいメッセージを表示することが重要です。
- **Client-Side Rendering**: `use client` ディレクティブが付与されているため、このコンポーネントはクライアントサイドでレンダリングされます。サーバーサイドレンダリング (SSR) や静的サイト生成 (SSG) との連携においては、初期表示時の挙動に注意が必要です。
```