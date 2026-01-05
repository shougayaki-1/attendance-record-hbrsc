```markdown
---
source_hash: 4c4a5e9bc63c4c37412dc5da7340769c
---

# edit-announcement-dialog.tsx の解説

## 1. 概要
このコンポーネントは、既存のお知らせ情報を編集するためのダイアログを提供します。ユーザーはタイトル、本文、重要度、および予約投稿日時を修正し、更新を保存できます。

## 2. 設計意図と役割
`edit-announcement-dialog.tsx` は、管理画面などでお知らせ情報をインタラクティブに編集するUI機能を提供するために存在します。Dialogコンポーネント (Radix UI) を利用してモーダル形式の編集インターフェースを実装しており、UI/UXの観点から編集作業を簡潔に行えるように設計されています。`updateAnnouncement` アクションと連携し、バックエンドへのデータ更新処理を担います。`client-side` で動作するため、ユーザーインタラクションに応じた動的なUI更新や状態管理が可能です。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[EditAnnouncementDialog Component] --> B{User Clicks Edit Button};
    B --> C[Dialog Opens];
    C --> D{User Edits Fields};
    D --> E[Form Submission];
    E --> F{Client-side Validation/State Update};
    F --> G[Call updateAnnouncement Action];
    G --> H{Server Response};
    H -- Success --> I[Toast Success & Dialog Close];
    H -- Error --> J[Toast Error & Display Errors];
    J --> K{User Corrects Errors or Cancels};
    I --> L[Component State Reset];
```

## 4. 主要な関数・コンポーネント
- **`EditAnnouncementDialog`**:
    - **役割**: お知らせ編集用のモーダルダイアログ全体を管理するReactコンポーネント。
    - **入出力**:
        - **Props**: `announcement` (編集対象のお知らせデータ `id`, `title`, `content`, `importance`, `scheduled_at`, `created_at` を含むオブジェクト)
        - **State**: `open` (ダイアログの開閉状態), `isSubmitting` (送信中フラグ), `errors` (フォームバリデーションエラー), `scheduledAt` (予約投稿日時)
        - **Actions**: `handleSubmit` (フォーム送信処理), `setOpen`, `setIsSubmitting`, `setErrors`, `setScheduledAt` (state更新関数)
- **`toLocalISOString`**:
    - **役割**: DateオブジェクトをローカルタイムゾーンのISO文字列 (`YYYY-MM-DDTHH:mm`) に変換するヘルパー関数。
    - **入出力**:
        - **引数**: `date` (Dateオブジェクト)
        - **戻り値**: `string` (ローカルタイムゾーンでのISO文字列)
- **`Dialog` / `DialogTrigger` / `DialogContent` / `DialogHeader` / `DialogTitle` / `DialogDescription` / `DialogFooter`**:
    - **役割**: Radix UI の Dialogコンポーネント群。モーダルUIの表示と操作を司る。
    - **入出力**: 各コンポーネントの標準的なProps/Children。`DialogTrigger` は `asChild` プロップスで内包する要素（Button）をトリガーとして機能させる。
- **`Button`**:
    - **役割**: UIアクション（編集トリガー、更新ボタン）を実行するボタンコンポーネント。
    - **入出力**: 標準的なButtonのProps。`variant`, `size`, `className` などでスタイルを適用。
- **`Input`**:
    - **役割**: テキスト入力フィールド（タイトル、予約投稿日時）コンポーネント。
    - **入出力**: 標準的なInputのProps。`type`, `name`, `defaultValue`, `value`, `onChange` など。
- **`Label`**:
    - **役割**: 入力フィールドのラベル表示コンポーネント。
    - **入出力**: 標準的なLabelのProps。`htmlFor` で対応するInputと紐付ける。
- **`RadioGroup` / `RadioGroupItem`**:
    - **役割**: 重要度選択のためのラジオボタンコンポーネント。
    - **入出力**: `value`, `id`, `name`, `defaultValue` などのProps。
- **`Textarea`**:
    - **役割**: 本文入力のための複数行テキストエリアコンポーネント。
    - **入出力**: 標準的なTextareaのProps。`id`, `name`, `defaultValue`, `required` など。
- **`Loader2`**:
    - **役割**: フォーム送信中のローディングスピナーアイコン。
    - **入出力**: `className`, `animate-spin` などのProps。
- **`CalendarClock`**:
    - **役割**: 予約投稿日時セクションのアイコン。
    - **入出力**: 標準的なIcon Props。
- **`FormError`**:
    - **役割**: バリデーションエラーメッセージを表示するコンポーネント。
    - **入出力**: `messages` (エラーメッセージの配列)

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `announcements` テーブル (更新処理 `updateAnnouncement` アクション経由)
- **インポートしている主要ライブラリ**:
    - `react`: React本体 (`useState`)
    - `react-dom`: (明示的にはインポートされていないが、React DOM の機能に依存)
    - `@radix-ui/react-dialog`: Dialogコンポーネント
    - `lucide-react`: アイコン (`Edit`, `Loader2`, `CalendarClock`)
    - `sonner`: トースト通知 (`toast.success`, `toast.error`)
    - `clsx` (または類似のユーティリティ, `cn`): クラス名の結合（`@/lib/utils` 経由）
- **依存している環境変数**:
    - 明示的に利用している環境変数はコード中には見られない。サーバーアクション (`updateAnnouncement`) 側で環境変数を利用している可能性はある。

## 6. セキュリティ・パフォーマンス上の注意点
- **クライアントサイドバリデーション**: UI上での直接的な入力バリデーション（`required`属性など）は行われているが、サーバーサイドでの厳密なバリデーションは `updateAnnouncement` アクションに委ねられている。不正なデータ送信を防ぐため、サーバーアクション側でのバリデーションは必須。
- **CSRF対策**: HTMLフォームの `method="post"` と `action` （サーバーアクション）の組み合わせは、意図しないリクエストを防ぐために安全である。`updateAnnouncement` アクション自体が、認証・認可のチェックを適切に行っていることが前提。
- **パフォーマンス**:
    - Dialogコンポーネントは初回レンダリング時には内容がレンダリングされないため、パフォーマンスへの影響は比較的小さい。
    - `isSubmitting` フラグによるボタンの無効化は、複数回クリックによる意図しない連続送信を防ぎ、パフォーマンスとUIの一貫性を保つ。
    - `toast` 通知はユーザーへのフィードバックを即座に提供するが、過剰な通知はUXを損なう可能性がある。
    - `cn` (utility function for class names) の利用は、動的なクラス名の適用を効率的に行う。
- **データ更新**: `updateAnnouncement` アクションはサーバーサイドで実行されるため、機密情報（APIキーなど）の漏洩リスクはない。ただし、`updateAnnouncement` アクション内でのデータ整合性チェックや、SQLインジェクションなどの対策が適切に行われていることが重要。
- **日付フォーマット**: `datetime-local` 入力はブラウザ依存のフォーマットに依存するため、異なるブラウザ環境での互換性に注意が必要。`toLocalISOString` はローカルタイムゾーンを基にするため、タイムゾーンの取り扱いには注意が必要。サーバーサイドでUTCに変換・保存・表示するなどの一貫した戦略が望ましい。
```