```markdown
source_hash: c66fa46030a356526f435b6bdb61f251
---

# csv-group-manager.tsx の解説

## 1. 概要
このコンポーネントは、CSVファイルを使って複数のメンバーを一度にグループに追加するためのUIを提供します。
CSVテンプレートのダウンロード、ファイルのアップロード、インポート内容のプレビュー、そして実際のデータ追加処理を行います。
インポート時には、メンバー名、生年月日、グループ名の紐付けを行います。

## 2. 設計意図と役割
ユーザーが手動で一人ずつメンバーをグループに追加する手間を省き、効率化するために開発されました。
特に、新メンバーの追加や、既存メンバーの所属変更が多い場合に有効です。
UI/UXは、段階的なウィザード形式（ガイド -> プレビュー -> 結果）を採用し、誤操作を防ぎつつ、直感的な操作性を実現しています。
技術スタックとしては、React (Client Components)、Next.js、Tailwind CSS、shadcn/ui を使用しており、モダンなWebアプリケーション開発のベストプラクティスに沿っています。
CSVのパースには `papaparse` を、アイコンには `lucide-react` を利用しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[DialogTrigger: FolderPlus Icon] --> B{Dialog open};
    B --> C{step: "guide"};
    C --> D[Download Template Button];
    C --> E[File Drop/Select Area];
    E -- File Upload --> F[processFile];
    F -- CSV Parsing --> G[Map to PreviewRow];
    G -- Data Valid --> H[setPreviewData];
    H --> I[setStep("preview")];
    I --> J{step: "preview"};
    J --> K[Table: Preview Data];
    K -- Edit Row --> L[Update previewData state];
    K -- Delete Row --> M[Filter previewData];
    J --> N[Submit Button];
    N -- Click --> O[handleSubmit];
    O --> P{Filter Valid Data};
    P --> Q[Call bulkAssignGroups API];
    Q -- API Response --> R{Success/Failure};
    R -- Success --> S[Show Success Toast];
    R -- Errors --> T[setResultErrors];
    T --> U[Display errors in Alert];
    R -- No Errors --> V[Close Dialog & Reset];
    R -- Failure --> W[Show Error Toast];
    W --> X[setResultErrors];
    X --> U;
    J --> Y[Back Button];
    Y --> Z[reset state];
    Z --> B;
    B -- Close Dialog --> AA[reset state];
    AA --> B;
```

## 4. 主要な関数・コンポーネント
- **`CsvGroupManager`**: メインコンポーネント。ダイアログの表示、状態管理、イベントハンドリングを担当します。
    - **Props**:
        - `teamId`: `string` - 対象となるチームのID。
    - **State Variables**:
        - `isOpen`: `boolean` - ダイアログが開いているかどうかの状態。
        - `step`: `"guide" | "preview"` - 現在の表示ステップ（ガイダンス画面 or プレビュー画面）。
        - `isDragging`: `boolean` - ファイルドロップエリアでドラッグ操作が行われているかの状態。
        - `isProcessing`: `boolean` - CSV処理中またはAPI通信中の状態。
        - `previewData`: `PreviewRow[]` - CSVから読み込まれ、プレビュー用データとして整形された配列。
        - `resultErrors`: `string[]` - API処理後に発生したエラーメッセージの配列。
    - **`handleDownloadTemplate`**: テンプレートCSVファイル（`group_assign_template.csv`）を生成し、ダウンロードする非同期関数。`papaparse` を使用してCSVを生成します。
    - **`processFile`**: アップロードされたCSVファイルを `papaparse` でパースし、`PreviewRow` 型の配列にマッピングして `previewData` ステートを更新する非同期関数。ヘッダーを認識し、複数のカラム名を許容します。
    - **`handleFileChange`**: ファイルインプット要素の `onChange` イベントハンドラ。選択されたファイルを `processFile` に渡します。
    - **`handleDrop`**: ファイルドロップエリアの `onDrop` イベントハンドラ。ドロップされたファイルがCSVであることを確認し、`processFile` に渡します。
    - **`handleSubmit`**: プレビュー画面で「所属を追加する」ボタンがクリックされた際の非同期関数。バリッドなデータのみを抽出し、`bulkAssignGroups` APIを呼び出します。
    - **`reset`**: ダイアログを閉じた際に、コンポーネントの状態を初期値に戻す関数。

- **`PreviewRow` (Type)**: CSVから読み込まれた個々の行を表すローカルで定義された型。`CsvGroupAssignmentData` を継承し、UI表示用の `id` と `error` プロパティを含みます。
    - `id`: `string` - 各行を一意に識別するためのID。
    - `memberName`: `string` - メンバー名。
    - `birthday`: `string` - 生年月日。
    - `groupName`: `string` - 追加するグループ名。
    - `error?`: `string` - その行にバリデーションエラーがある場合のメッセージ。

- **UI Components (shadcn/ui)**:
    - `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogTrigger`: ダイアログUIのコンテナとトリガー。
    - `Button`: 操作ボタン（テンプレートダウンロード、追加、戻るなど）。
    - `Input`: CSVヘッダーに対応する入力フィールド（プレビュー時）。
    - `Table`, `TableBody`, `TableCell`, `TableHead`, `TableHeader`, `TableRow`: プレビューデータを表示するテーブル。
    - `Loader2`, `Download`, `Upload`, `Trash2`, `FolderPlus`, `UserPlus`: アイコン（lucide-react）。
    - `Alert`, `AlertDescription`: API処理で発生したエラーメッセージの表示。

## 5. データモデル・依存関係
- **利用しているAPI**:
    - `@/actions/group-actions` の `bulkAssignGroups`: サーバーサイドでCSVデータを処理し、グループへの所属をデータベースに一括追加する非同期関数。
        - **Input**: `teamId: string`, `payload: CsvGroupAssignmentData[]`
        - **Output**: `{ success: boolean; count?: number; error?: string; errors?: string[] }`
- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useRef`
    - `papaparse`: CSVのパースおよび生成。
    - `lucide-react`: アイコンコンポーネント。
    - `shadcn/ui` (UIコンポーネント): `dialog`, `button`, `input`, `table`, `alert` など。
    - `@/lib/utils` (`cn`): Tailwind CSSクラス名の結合ユーティリティ。
    - `sonner`: トースト通知表示。
- **依存している環境変数**: 該当なし（このコンポーネント単体では直接的な環境変数への依存はありませんが、`@/actions/group-actions` がデータベース接続などのために依存している可能性があります）。
- **利用しているSupabaseテーブル**: 直接的な参照はありませんが、`bulkAssignGroups` アクションが `members` や `groups` などのテーブルにアクセスする可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **バリデーション**:
    - CSVファイルアップロード時: `file.type === "text/csv"` のチェックのみ。ファイル内容の厳密なバリデーションは `processFile` 内で行われています。
    - `processFile` 内: メンバー名、生年月日、グループ名が空でないかチェック。エラーがある場合は `PreviewRow` に `error` プロパティを設定し、テーブル行に `bg-red-50` クラスを適用します。
    - `handleSubmit` 前: `previewData.filter(d => !d.error)` により、エラーのある行はAPIに送信されません。
    - `bulkAssignGroups` API: サーバーサイドで最終的なデータ検証（例: メンバーの存在確認、グループの存在確認、生年月日のフォーマット検証など）を行うことが強く推奨されます。
- **パフォーマンス**:
    - CSVパース: `papaparse` は、大きなファイルでもストリーミングパースなどをサポートしていますが、本実装ではデフォルトの `parse` を使用しています。非常に大きなCSVファイル（数万行以上）を扱う場合、ブラウザのメモリ使用量が増加する可能性があります。必要に応じて、`worker` を使用するなどの最適化を検討してください。
    - API呼び出し: `bulkAssignGroups` は一括処理を行うため、個別のAPI呼び出しより効率的です。
    - UIレンダリング: プレビューテーブルは `max-h-[90vh]` と `overflow-y-auto` でスクロール可能にしており、大量のデータでも画面表示が崩れないように配慮されています。`key` プロパティは `row.id` でユニークに設定されています。
- **CSRF対策**: `bulkAssignGroups` はサーバーサイドアクションであり、Next.js の App Router のサーバーアクションの仕組みにより、CSRF対策が組み込まれています。
- **入力サニタイズ**: CSVから読み込んだデータは、そのまま `Input` コンポーネントに表示・編集されています。APIに渡す前に、XSS攻撃を防ぐためのサニタイズ処理（例: `DOMPurify` の使用）を `handleSubmit` 内で行うことが望ましいです。ただし、今回はUI上での編集を前提とし、直接HTMLとしてレンダリングされないため、リスクは限定的です。
```