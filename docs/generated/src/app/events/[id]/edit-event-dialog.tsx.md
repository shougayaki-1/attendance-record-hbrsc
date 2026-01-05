```markdown
---
source_hash: 7a6ea23df0011043316973ca15f9a03e
---

# edit-event-dialog.tsx の解説

## 1. 概要
このコンポーネントは、既存のイベント情報を編集・削除するためのダイアログを表示します。ユーザーはイベントのタイトル、日時、場所、詳細などを変更できます。また、設定されたテンプレートを利用して場所や詳細情報を簡単に入力したり、対象学年を選択したりできます。

## 2. 設計意図と役割
`edit-event-dialog.tsx` は、イベント管理機能における編集インターフェースを担います。サーバーアクション (`updateEvent`, `deleteEvent`) を介してバックエンドと非同期通信を行い、データの永続化と状態管理を行います。
- **UIフレームワーク**: React (Next.js App Router / Client Component)
- **UIライブラリ**: shadcn/ui (Dialog, Button, Input, Label, Select, Textarea, Checkbox)
- **状態管理**: React `useState` Hook
- **ルーティング**: Next.js `useRouter` Hook (更新後のリダイレクト、またはデータ更新による再描画トリガー)
- **日付操作**: `date-fns` (フォーマット), JavaScript `Date` Object
- **ユーティリティ**: `clsx` (クラス名結合), `lib/utils` (cn関数), `lib/grade-logic` (学年計算ロジック)
- **通知**: `sonner` (成功・失敗メッセージ表示)

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[EditEventDialog コンポーネント] --> B{DialogTrigger: 編集ボタンクリック};
    B --> C[Dialog コンポーネント開く];
    C --> D{フォーム初期化};
    D --> E[イベントデータから初期値設定];
    E --> F[日付/時刻/タイトル/場所/詳細/対象学年/予約投稿日時 State 設定];
    F --> G[フォーム描画];

    G -- ユーザー入力 --> H[State 更新];
    H -- 日付変更 --> I[dateStr State 更新];
    H -- 場所選択 --> J[locationTemplates から場所名/URL 取得];
    H -- 詳細テンプレート挿入 --> K[description State に追記];
    H -- 対象学年選択 --> L[gradeOffsets State 更新];
    H -- 予約投稿日時クリア --> M[scheduledAt State クリア];

    G -- submit イベント --> N[handleSubmit 関数実行];
    N --> O[FormData 作成];
    O --> P[event-actions.ts の updateEvent 関数呼び出し];
    P -- 成功 --> Q[toast.success];
    Q --> R[Dialog クローズ];
    R --> S[Router.refresh() / Redirect (implicit)];
    P -- エラー --> T[toast.error];
    T --> U[errors State 設定];
    U --> V[フォームにエラー表示];

    G -- delete ボタンクリック --> W[handleDelete 関数実行];
    W -- confirm ダイアログ --> X{ユーザー確認};
    X -- Yes --> Y[event-actions.ts の deleteEvent 関数呼び出し];
    Y -- 成功 --> Z[toast.success];
    Z --> AA[Dialog クローズ];
    AA --> BB[Router.refresh() / Redirect (implicit)];
    Y -- エラー --> CC[toast.error];
```

## 4. 主要な関数・コンポーネント
- **`EditEventDialog({ event, teamConfig, locationTemplates, descriptionTemplates, team }: Props)`**:
    - **役割**: イベント編集ダイアログ全体を管理するReactコンポーネント。
    - **入力**:
        - `event`: 編集対象のイベントデータ (`Event` 型)。
        - `teamConfig`: イベントタイプとして利用可能な文字列配列 (例: `['練習', '試合', 'その他']`)。
        - `locationTemplates`: 場所テンプレートのリスト (`LocationTemplate[]`)。
        - `descriptionTemplates`: 詳細テンプレートのリスト (`DescriptionTemplate[]`)。
        - `team`: チーム設定情報 (`fiscal_year_start_month`, `fiscal_year_start_day`, `grade_config`, `category` を含む `Pick<Team, ...>` 型)。
    - **出力**: Dialogコンポーネント。

- **`toLocalISOString(date: Date)`**:
    - **役割**: JavaScriptの `Date` オブジェクトを、`YYYY-MM-DDTHH:MM` 形式のローカルタイムゾーン文字列に変換するヘルパー関数。HTML `datetime-local` input 用。
    - **入力**: `Date` オブジェクト。
    - **出力**: ローカルISO文字列 (`string`)。

- **`handleSubmit(e: React.FormEvent<HTMLFormElement>)`**:
    - **役割**: フォーム送信時のイベントハンドラ。入力データを `FormData` に整形し、`updateEvent` サーバーアクションを呼び出す。
    - **入力**: `React.FormEvent`。
    - **出力**: なし (非同期処理)。`toast` で結果を表示し、ダイアログを閉じるかエラーを表示する。

- **`handleDelete()`**:
    - **役割**: イベント削除ボタンクリック時のイベントハンドラ。確認ダイアログを表示後、`deleteEvent` サーバーアクションを呼び出す。
    - **入力**: なし。
    - **出力**: なし (非同期処理)。`toast` で結果を表示し、ダイアログを閉じる。

- **`handleLocationSelect(locId: string)`**:
    - **役割**: 場所テンプレート選択時のイベントハンドラ。選択されたテンプレートIDから場所名とURLを取得し、フォームデータStateを更新する。
    - **入力**: 選択された場所テンプレートのID (`string`)。
    - **出力**: なし。

- **`handleInsertDesc(content: string)`**:
    - **役割**: 詳細テンプレート挿入ボタンクリック時のイベントハンドラ。テンプレートのコンテンツを現在の詳細テキストの末尾に追加する。
    - **入力**: 挿入するテンプレートのコンテンツ (`string`)。
    - **出力**: なし。

- **`handleGradeChange(offset: string, checked: boolean)`**:
    - **役割**: 対象学年チェックボックスの状態変更時のイベントハンドラ。選択された学年のオフセットを `gradeOffsets` State に追加または削除する。
    - **入力**:
        - `offset`: 学年オフセット (`string`)。
        - `checked`: チェック状態 (`boolean`)。
    - **出力**: なし。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル (推測)**: `events`, `teams`, `location_templates`, `description_templates`
- **インポートしている主要ライブラリ**:
    - `react`: `useState`
    - `next/navigation`: `useRouter`
    - `date-fns`: `format`
    - `lucide-react`: アイコン群 (`Edit`, `Loader2`, `MapPin`, `Plus`, `CalendarClock`, `Trash2`, `X`)
    - `sonner`: `toast` (success, error)
    - `@radix-ui/react-dialog`: `Dialog` コンポーネント
    - `@radix-ui/react-dialog`: `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogTrigger`, `DialogFooter`, `DialogDescription`
    - `@radix-ui/react-input`: `Input`
    - `@radix-ui/react-label`: `Label`
    - `@radix-ui/react-select`: `Select`, `SelectContent`, `SelectItem`, `SelectTrigger`, `SelectValue`
    - `@radix-ui/react-textarea`: `Textarea`
    - `@radix-ui/react-checkbox`: `Checkbox`
    - `tailwindcss/animate-presence-child`: (恐らく `cn` 関数内で利用、tailwind-mergeと組み合わせて使用)
    - `clsx`: (恐らく `cn` 関数内で利用)
    - `lib/utils`: `cn` 関数 (Tailwind CSS クラス名結合)
    - `lib/grade-logic`: `DEFAULT_GRADE_CONFIG`, `getCurrentFiscalYear`, `GradeConfig`
    - `components/ui/*`: shadcn/ui コンポーネント
    - `actions/event-actions`: `updateEvent`, `deleteEvent` (サーバーアクション)
    - `types/app`: `Event`, `Team`, `LocationTemplate`, `DescriptionTemplate` (型定義)

- **依存している環境変数**: 明示的な依存関係はコードからは読み取れないが、Next.jsのバックエンド機能 (`actions` ディレクトリ) は通常、環境変数 (`.env` ファイル) を参照してSupabaseクライアントなどを初期化する。

## 6. セキュリティ・パフォーマンス上の注意点
- **バリデーション**:
    - クライアントサイドでの基本的な入力チェック (`required` 属性、`type="date"`, `type="time"`) が行われています。
    - サーバーアクション (`updateEvent`, `deleteEvent`) 内で、より厳格なバックエンドバリデーションが行われているはずですが、コードからは確認できません。`res?.fieldErrors` によるエラーハンドリングから、サーバーサイドでのフィールドごとのバリデーションが存在することが示唆されます。
    - `dateStr` (日付) が必須項目として設定されています。
- **CSRF対策**: Next.jsのサーバーアクションは、デフォルトでCSRF保護が有効になっている可能性があります。使用している認証メカニズム（例: NextAuth.js）によって制御されます。
- **データ整合性**:
    - `endAt` が `startTime` より前の値にならないようなバリデーションは、フロントエンドには実装されていません。サーバーサイドでのチェックが必要です。
    - `scheduledAt` が過去の日付にならないかどうかのチェックも、サーバーサイドで行われるべきです。
- **パフォーマンス**:
    - `useState` によるクライアントサイドの状態管理は、ダイアログが開いている間は効率的です。
    - サーバーアクションへのAPIコールは非同期で行われ、UIのブロッキングを防ぎます。
    - `isSubmitting` および `isDeleting` フラグによるローディング表示は、ユーザーエクスペリエンスを向上させます。
    - `Loader2` コンポーネントのアニメーションは、ローディング状態を視覚的に示します。
    - `cn` 関数によるクラス名の効率的な結合は、Tailwind CSSの活用において一般的です。
    - `sonner` によるトースト通知は、ユーザーへのフィードバックを迅速かつ邪魔にならない形で行います。
    - `useRouter().refresh()` (またはそれに類するリフレッシュ処理) が、更新後に実行されることで、表示されているリストなどのデータが最新の状態に保たれることが期待されます。
- **機密情報**: パスワードやAPIキーなどの機密情報は、クライアントサイドコード (`.tsx` ファイル) に直接含めるべきではありません。これらの値は、サーバーアクション内で環境変数から取得されるべきです。
```