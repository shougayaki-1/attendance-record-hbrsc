---
source_hash: bbdf6db727f398727eee6ded08a03c3a
---

# src/app/super-admin/admin-team-row.tsx の解説

## 1. 概要
このコンポーネントは、管理画面でチーム情報を一覧表示するための行（テーブルの1行）を生成します。
各チームのステータス（プランやGAS連携の有効/無効）をリアルタイムで更新し、UIの変更を即座に反映させます。

## 2. 設計意図と役割
`AdminTeamRow` コンポーネントは、スーパーアドミン向けのチーム一覧画面 (`src/app/super-admin/page.tsx` から呼び出されることを想定) において、個々のチーム情報を表示し、そのステータスを操作するためのUI要素を提供します。

*   **UIの即時更新 (Optimistic UI)**: ユーザーのアクション（プラン変更やGAS連携のオン/オフ）に対して、サーバーからの応答を待たずにUIを即座に更新することで、ユーザー体験を向上させます。`useOptimistic` フックと `startTransition` を活用しています。
*   **サーバーアクションとの連携**: 実際のデータ更新は `updateTeamStatus` というサーバーアクションを介して行われます。これにより、クライアントサイドのロジックとサーバーサイドのロジックを分離し、コードの保守性を高めています。
*   **状態管理**: `useState` を使用して、ローディング状態 (`isLoading`) を管理しています。
*   **UIコンポーネント**: shadcn/ui の `TableRow`, `TableCell`, `Select`, `Switch` コンポーネントを利用して、統一感のあるモダンなUIを実現しています。
*   **日付フォーマット**: `date-fns` ライブラリを使用して、作成日時の表示フォーマットを整えています。
*   **通知**: `sonner` ライブラリを使用して、更新成功時や失敗時にユーザーにフィードバックを提供します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[AdminTeamRow コンポーネント] --> B{チームデータを受け取る (props.team)}
    B --> C[useOptimistic フックで楽観的UI状態を初期化]
    C --> D[チーム名、ID、オーナー名、メンバー数、作成日時を表示]
    D --> E[プラン選択 (Select)]
    E --> F{プラン変更イベント (handleChangePlan)}
    F --> G[楽観的UI状態を更新 (setOptimisticTeam)]
    F --> H[サーバーアクション実行 (updateTeamStatus)]
    H --> I{サーバーアクション成功}
    I -- 成功 --> J[ローディング状態解除 (setIsLoading)]
    I -- 失敗 --> K[エラー通知 (toast.error)]
    K --> J
    D --> L[GAS連携スイッチ (Switch)]
    L --> M{スイッチ変更イベント (handleToggleGas)}
    M --> G
    M --> H
    J --> N[ローディングスピナー表示/非表示]
    N --> O[表示 (TableRow)]
```

## 4. 主要な関数・コンポーネント

*   **`AdminTeamRow({ team }: { team: TeamSummary })`**:
    *   **役割**: チーム一覧の1行として、チームの基本情報、プラン、GAS連携ステータスを表示・操作する。
    *   **入力**: `team` (object) - `TeamSummary` 型のチームデータ。
    *   **出力**: `TableRow` コンポーネント。

*   **`useState(false)`**:
    *   **役割**: サーバーアクション実行中のローディング状態を管理する。
    *   **入出力**: `isLoading` (boolean), `setIsLoading` (function)

*   **`useOptimistic(team, (state, newStatus: Partial<TeamSummary>) => ({ ...state, ...newStatus }))`**:
    *   **役割**: サーバーからの応答を待たずにUIを即座に更新（楽観的更新）するための状態管理。
    *   **入力**:
        *   `team`: 初期状態となるチームデータ。
        *   `updater`: 状態を更新するための関数。新しいステータス (`newStatus`) を受け取り、現在の状態 (`state`) にマージする。
    *   **出力**: `optimisticTeam` (object) - 楽観的更新されたチームデータ。

*   **`startTransition(() => { ... })`**:
    *   **役割**: UIの更新を非同期で行い、レンダリングのブロッキングを防ぐ。楽観的UIの更新に使用。
    *   **入出力**: 更新処理を実行するコールバック関数。

*   **`handleToggleGas(checked: boolean)`**:
    *   **役割**: GAS連携スイッチの状態変更を処理する。
    *   **入力**: `checked` (boolean) - スイッチの新しい状態（true: 有効, false: 無効）。
    *   **処理**:
        1.  `startTransition` 内で `setOptimisticTeam` を呼び出し、UIを即座に更新。
        2.  `toast.success` でユーザーに成功を通知。
        3.  `setIsLoading(true)` でローディング状態を開始。
        4.  `updateTeamStatus` サーバーアクションを呼び出して、サーバー側の状態を更新。
        5.  エラー発生時は `toast.error` で通知。
        6.  `finally` ブロックで `setIsLoading(false)` を実行し、ローディング状態を終了。

*   **`handleChangePlan(plan: string)`**:
    *   **役割**: プラン選択の変更を処理する。
    *   **入力**: `plan` (string) - 選択された新しいプラン名。
    *   **処理**: `handleToggleGas` と同様のロジックで、楽観的UI更新、サーバーアクション実行、ローディング状態管理、通知を行う。

*   **`format(new Date(optimisticTeam.created_at), "yyyy/MM/dd")`**:
    *   **役割**: `date-fns` を使用して、チーム作成日時を指定されたフォーマット (`yyyy/MM/dd`) に変換して表示する。

*   **`toast.success(...)`, `toast.error(...)`**:
    *   **役割**: `sonner` ライブラリを使用して、ユーザーに操作の結果（成功・失敗）を通知する。

*   **`Loader2`**:
    *   **役割**: ローディング中に表示されるスピナーアイコン。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   (ソースコードからは直接特定できませんが、`TeamSummary` 型や `updateTeamStatus` アクションの処理内容から、`teams` テーブルやそれに類するテーブルへのアクセスが想定されます。)

*   **インポートしている主要ライブラリ**:
    *   `react`: `useState`, `useOptimistic`, `startTransition`
    *   `@/actions/super-admin-actions`: `TeamSummary`, `updateTeamStatus` (カスタムサーバーアクション)
    *   `@/components/ui/table`, `@/components/ui/switch`, `@/components/ui/select`: shadcn/ui のUIコンポーネント
    *   `date-fns`: `format` (日付フォーマット)
    *   `sonner`: `toast` (通知)
    *   `lucide-react`: `Loader2` (スピナーアイコン)

*   **依存している環境変数**:
    *   (ソースコードからは直接特定できませんが、Supabaseクライアントや認証情報などがバックグラウンドで利用されている可能性があります。)

## 6. セキュリティ・パフォーマンス上の注意点

*   **セキュリティ**:
    *   **サーバーアクションの権限**: `updateTeamStatus` サーバーアクションには、適切な権限チェック（例: スーパーアドミンのみが実行可能）が実装されている必要があります。クライアントサイドでのUI操作は、サーバーサイドでの検証をバイパスするものではありません。
    *   **入力バリデーション**: `updateTeamStatus` サーバーアクション内で、受け取った `billing_plan` や `is_gas_enabled` の値が不正でないかのバリデーションを徹底してください。

*   **パフォーマンス**:
    *   **楽観的UI**: ユーザー体験は向上しますが、サーバーとの状態の同期ズレが発生する可能性もゼロではありません。ネットワーク遅延やサーバーエラー時のエラーハンドリングを強化し、必要に応じてユーザーにリロードを促すなどのフォールバック戦略を検討してください。
    *   **レンダリング**: `startTransition` の使用は、UIの反応性を向上させますが、過度な状態更新はパフォーマンスに影響を与える可能性があります。
    *   **データ取得**: このコンポーネントは `TeamSummary` をpropsとして受け取っています。親コンポーネント（例: `src/app/super-admin/page.tsx`）で効率的にデータを取得・フェッチし、不要な再フェッチを防ぐためのキャッシング戦略（React Query, SWR, Next.js のデータフェッチ機能など）を検討してください。
    *   **`isLoading`**: ローディング状態の管理は `isLoading` フラグで行われていますが、複数の非同期操作が同時に実行される場合、これらの状態管理が複雑になる可能性があります。必要に応じて、より洗練された状態管理ライブラリやカスタムフックの導入を検討してください。