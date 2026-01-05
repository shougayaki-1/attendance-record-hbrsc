```markdown
---
source_hash: c400ad1d62d094d25727feb801b0aefd
---

# invitation-manager-dialog.tsx の解説

## 1. 概要
このコンポーネントは、チームの招待状況を管理するためのダイアログです。招待されているメンバーの一覧表示、招待リンクのコピー、メール送信、PDFダウンロード、一括再生成、招待の取り消しといった機能を提供します。

## 2. 設計意図と役割
チーム管理者が、招待状況を視覚的に把握し、必要なアクションを効率的に実行できるようにするために開発されました。UIフレームワークとしてReact、状態管理には`useState`と`useOptimistic`を使用し、サーバーアクションとの連携により、UXを損なわずに非同期処理を実現しています。UIコンポーネントには Shadcn/ui を採用し、一貫性のあるデザインとアクセシビリティを確保しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[InvitationManagerDialog コンポーネント] --> B{Dialog Open/Close};
    B -- 開く --> C[招待リスト表示];
    C --> D{検索/フィルタリング};
    D --> E[招待アイテム描画];
    E --> F[個別の操作ボタン];
    F -- PDFダウンロード --> G[PDF生成/ダウンロード];
    F -- PDF共有 --> H[Web Share API / PDF生成];
    F -- リンクコピー --> I[Clipboard API];
    F -- メール送信 --> J[mailto: URL生成];
    F -- 招待取消 --> K[確認ダイアログ];
    K -- 確定 --> L[useOptimistic (削除), cancelInvitation Action];
    M[一括操作ボタン] --> N{全選択/解除};
    M --> O[PDF一括ダウンロード];
    M --> P[GASメール送信];
    M --> Q[リンク一覧コピー];
    R[全て再生成ボタン] --> S[再生成確認ダイアログ];
    S -- 確定 --> T[useOptimistic (リセット), regenerateAllTeamInvitations Action];
    L --> U[Toast通知];
    T --> U;
    O --> U;
    P --> U;
    Q --> U;
    G --> U;
    H --> U;
    I --> U;
    J --> U;
    U --> C;
    U --> V[router.refresh];
    V --> C;
```

## 4. 主要な関数・コンポーネント
- **`InvitationManagerDialog`**: メインコンポーネント。ダイアログの開閉、状態管理、UI要素のレンダリングを行います。
    - **`Props`**: `teamId`, `teamName`, `invitations` (初期招待データ)
    - **`useState`**: `open`, `isDeleting`, `copiedId`, `processingId`, `isBulkPdfProcessing`, `isSendingGas`, `isRegenerateDialogOpen`, `regenerateExpiresIn`, `isRegenerating`, `deleteTargetId`, `selectedIds`, `searchQuery`
    - **`useOptimistic`**: `optimisticInvitations`: `InviteOptimisticAction` (type: "delete" | "regenerate") に基づいてUIの状態を即時更新します。
    - **`filteredInvitations`**: `searchQuery` に基づいて招待リストをフィルタリングする `useMemo`。
    - **`selectedInvitations`**: `selectedIds` に基づいて選択された招待リストを取得する `useMemo`。
    - **`toggleSelectAll`**: 全ての招待を選択/解除する関数。
    - **`toggleSelect`**: 個別の招待を選択/解除する関数。
    - **`handleCopyCode`**: 招待コードをクリップボードにコピーする関数。
    - **`handleCopyLink`**: 招待リンクをクリップボードにコピーする関数。
    - **`handleSendMail`**: メールクライアントを起動し、招待メールのテンプレートを表示する関数。
    - **`executeDelete`**: 招待の取り消しを実行する非同期関数。`cancelInvitation` アクションを呼び出します。
    - **`executeRegenerate`**: 全ての招待を再生成する非同期関数。`regenerateAllTeamInvitations` アクションを呼び出します。
    - **`createPdfData`**: PDF生成用のデータ形式に変換するヘルパー関数。
    - **`handleBulkDownload`**: 選択された招待のPDFを一括ダウンロードする関数。
    - **`handleGasSend`**: Google Apps Script (GAS) を介したメール送信をリクエストする関数。
    - **`handlePdfAction`**: 個別の招待PDFをダウンロードまたは共有する関数。
    - **`handleCopyAllLinks`**: 選択された招待のリンクをまとめてコピーする関数。
    - **`renderExpiration`**: 招待の有効期限を表示するヘルパー関数。無期限の場合はInfinityアイコンを表示。

## 5. データモデル・依存関係
- **`InvitationData` 型**:
    - `id`: string
    - `email`: string | null
    - `code`: string | null
    - `pin`: string | null
    - `token`: string
    - `target_names`: string | null
    - `expires_at`: string
    - `role`: string | null (例: 'general')
- **インポートしている主要ライブラリ**:
    - `react` (useState, useMemo, useOptimistic, startTransition)
    - `next/navigation` (useRouter)
    - `@react-email/components` (メールテンプレート用 - コード上には直接見えないが、sendBatchMailViaGas内部で利用される可能性)
    - `lucide-react` (アイコン)
    - `date-fns` (format)
    - `sonner` (toast通知)
    - `jspdf` (PDF生成 - `generateInvitationPdf` 内部で利用)
- **依存しているサーバーアクション**:
    - `@/actions/member-invite-actions`: `cancelInvitation`, `regenerateAllTeamInvitations`
    - `@/actions/gas-actions`: `sendBatchMailViaGas`
- **依存しているUIコンポーネント**:
    - `@/components/ui/button`
    - `@/components/ui/dialog`
    - `@/components/ui/table`
    - `@/components/ui/badge`
    - `@/components/ui/checkbox`
    - `@/components/ui/input`
    - `@/components/ui/alert-dialog`
    - `@/components/ui/select`
    - `@/components/ui/label`
- **依存しているヘルパー/ユーティリティ**:
    - `@/lib/pdf-generator`: `generateInvitationPdf`

## 6. セキュリティ・パフォーマンス上の注意点
- **セキュリティ**:
    - 招待リンクにはランダムなトークンが使用されており、直接URLを知っている、または推測しない限りアクセスできません。
    - サーバーアクション (`cancelInvitation`, `regenerateAllTeamInvitations`, `sendBatchMailViaGas`) では、適切な認可チェック（例: チームオーナーのみが実行可能など）がサーバー側で実装されている必要があります。
    - `sendBatchMailViaGas` は、クライアント側で確認ダイアログを表示しますが、実際のメール送信はGASに委譲されており、Gmailの送信制限やスパム判定に注意が必要です。
- **パフォーマンス**:
    - `useMemo` を活用して、`filteredInvitations` および `selectedInvitations` の計算コストを削減しています。
    - `useOptimistic` を使用することで、サーバーアクションの完了を待たずにUIを更新し、ユーザー体験を向上させています。
    - 大量の招待データがある場合、リストのスクロールパフォーマンスのために仮想リスト (例: `react-virtualized`) の導入を検討する価値があるかもしれません。
    - PDF生成やGAS送信は非同期で行われますが、UIのブロックを防ぐためにローディングインジケーター (`Loader2`) が表示されます。
```