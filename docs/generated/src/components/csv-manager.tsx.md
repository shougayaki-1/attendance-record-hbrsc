```markdown
---
source_hash: caa491db9536ade881f5100e2f989467
---

# src/components/csv-manager.tsx の解説

## 1. 概要
このコンポーネントは、CSVファイルを用いたメンバーの一括管理機能を提供します。CSVのエクスポート、テンプレートのダウンロード、およびCSVファイルからのメンバー追加、編集、削除のインポートが可能です。

## 2. 設計意図と役割
チームメンバーの管理を効率化するため、CSV形式での一括操作を可能にするUIコンポーネントです。既存メンバーのエクスポート機能により、オフラインでの編集やバックアップが容易になります。また、CSVファイルからのインポート機能により、多数のメンバー情報を迅速に登録・更新・削除できます。
本コンポーネントは、`Dialog`コンポーネントを基盤とし、`useState`でUIの状態（表示ステップ、ドラッグ＆ドロップ状態、処理中状態など）を管理しています。ファイル操作には`papaparse`ライブラリを使用し、バックエンドとの連携には`@/actions/member-invite-actions`の`bulkManageMembers`関数を利用しています。UIコンポーネントはShadcn/uiをベースに構築されています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[CsvManager Component] --> B{Dialog Open State};
    B -- True --> C[Render Dialog Content];
    B -- False --> D[Dialog Closed];

    C --> E{Step State};
    E -- "guide" --> F[Guide View];
    F --> G[Export Button];
    G --> H(Call handleExport);
    F --> I[Download Template Button];
    I --> J(Call handleDownloadTemplate);
    F --> K[File Drop/Input Area];
    K -- File Selected --> L(Call processFile);
    L --> M[Parse CSV with PapaParse];
    M --> N[Map to PreviewRow Data];
    N --> O{Data Valid?};
    O -- Yes --> P[Update previewData State];
    P --> Q[Set Step to "preview"];
    O -- No --> R[Show Error Toast];
    R --> D;

    E -- "preview" --> S[Preview View];
    S --> T[Editable Table of PreviewRows];
    T -- User Edits --> U(Call handleUpdateRow);
    U --> P;
    T -- Delete Row --> V(Call handleDeleteRow);
    V --> P;
    S --> W[Submit Button];
    W --> X{Confirm?};
    X -- Yes --> Y(Call handleSubmit);
    Y --> Z[Call bulkManageMembers Action];
    Z --> AA{Action Success?};
    AA -- Yes --> BB[Process Results];
    BB -- Invites Exist --> CC[Set inviteResult State];
    CC --> DD[Set Step to "result"];
    BB -- No Invites --> EE[Close Dialog];
    EE --> D;
    AA -- No --> FF[Show Error Toast];
    FF --> D;
    X -- No --> D;

    E -- "result" --> GG[Result View];
    GG --> HH[Display Invite Links];
    GG --> II[Close Button];
    II --> EE;

    D --> JJ[Reset State];

    subgraph File Handling
        K
        L
        M
        N
    end

    subgraph Data Management
        P
        U
        V
        Y
        BB
    end

    subgraph UI States
        B
        E
        C
        F
        S
        GG
    end

    subgraph Actions
        G
        I
        W
        Y
        Z
    end
```

## 4. 主要な関数・コンポーネント
-   **`CsvManager({ teamId, members, fMonth, fDay, gradeConfig, teamCategory, baseGraduationAge })`**:
    *   **役割**: CSVファイルを用いたメンバーの一括管理UIを提供するReactコンポーネント。
    *   **入出力**:
        *   **入力 (Props)**:
            *   `teamId` (string): 操作対象のチームID。
            *   `members` (ExportableMember[]): 現在のチームメンバーリスト。
            *   `fMonth` (number): フィルター月。
            *   `fDay` (number): フィルター日。
            *   `gradeConfig` (GradeConfig[]): 学年設定。
            *   `teamCategory` (string): チームカテゴリ。
            *   `baseGraduationAge` (number): 基本卒業年齢。
        *   **出力**: UI要素 (Dialog, Button, Input, Tableなど)。

-   **`handleExport()`**:
    *   **役割**: 現在のメンバーリストをCSV形式でダウンロードする。
    *   **入出力**: CSVダウンロード処理を実行。

-   **`handleDownloadTemplate()`**:
    *   **役割**: CSVインポート用のテンプレートファイルをダウンロードする。
    *   **入出力**: テンプレートCSVファイルをダウンロード。

-   **`processFile(file: File)`**:
    *   **役割**: アップロードされたCSVファイルを解析し、プレビュー用のデータに変換する。
    *   **入出力**:
        *   **入力**: `File`オブジェクト。
        *   **出力**: `previewData`ステートを更新し、UIを`preview`ステップへ遷移させる。エラー時はトースト表示。

-   **`handleFileChange(e)`**:
    *   **役割**: ファイルインプット要素の変更を検知し、`processFile`を呼び出す。
    *   **入出力**: `ChangeEvent<HTMLInputElement>`。

-   **`handleDrop(e)`**:
    *   **役割**: ドラッグ＆ドロップされたファイルがCSVであることを確認し、`processFile`を呼び出す。
    *   **入出力**: `DragEvent<HTMLDivElement>`。

-   **`handleUpdateRow(idx, field, value)`**:
    *   **役割**: プレビューテーブルの特定の行の特定のフィールドを更新する。
    *   **入出力**:
        *   **入力**: `idx` (string), `field` (keyof PreviewRow), `value` (string)。
        *   **出力**: `previewData`ステートを更新。

-   **`handleDeleteRow(idx)`**:
    *   **役割**: プレビューテーブルから指定された行を削除する。
    *   **入出力**: `idx` (string)。`previewData`ステートを更新。

-   **`handleSubmit()`**:
    *   **役割**: プレビューで確認されたデータ（エラーのないもの）をバックエンドAPI(`bulkManageMembers`)に送信する。
    *   **入出力**: API呼び出し結果に基づき、`inviteResult`ステートの更新やUIの遷移、トースト表示を行う。

-   **`reset()`**:
    *   **役割**: Dialogを閉じる際に、コンポーネントのステートを初期状態に戻す。
    *   **入出力**: ステートを初期化。

-   **`CommandBadge({ cmd })`**:
    *   **役割**: 操作コマンド（add, edit, delete）を視覚的に表示するバッジコンポーネント。
    *   **入出力**: `cmd` (string) に応じた`Badge`コンポーネント。

## 5. データモデル・依存関係
-   **利用しているSupabaseテーブル**: 直接的なテーブル操作はこのコンポーネント内では行われていません。`@/actions/member-invite-actions`内でSupabaseのメンバー関連テーブル（例: `members`テーブル）を操作していると推測されます。
-   **インポートしている主要ライブラリ**:
    *   `react` (useState, useRef): Reactのフック。
    *   `papaparse` (default): CSVのパース、アンパース用。
    *   `lucide-react`: アイコンライブラリ。
    *   `sonner`: トースト通知ライブラリ。
    *   `@/actions/member-invite-actions`: バックエンドAPI呼び出し。
    *   `@/lib/utils` (cn): クラス名結合ユーティリティ。
    *   `@/types/app` (Member): メンバー型定義。
    *   `@/lib/grade-logic` (GradeConfig): 学年設定型定義。
    *   Shadcn/ui コンポーネント群 (`Button`, `Dialog`, `Input`, `Alert`, `Select`, `Table`, `Label`, `Badge`): UIコンポーネント。
-   **依存している環境変数**:
    *   `window.location.origin`: 招待リンク生成に使用。

## 6. セキュリティ・パフォーマンス上の注意点
-   **バリデーション**:
    *   CSVインポート時、`command`、`name`、`id`、`email`などの必須項目や関連性をチェックし、エラーや警告を`PreviewRow`に付与しています。
    *   `role`は定義済みのリスト (`admin`, `manager`, `coach`, `general`) にのみ許容されます。
    *   `command`は「追加」「編集」「削除」などの日本語や英語のバリエーションを正規化しています。
-   **パフォーマンス**:
    *   大容量のCSVファイルを処理する場合、`papaparse`のパフォーマンスが重要になります。`skipEmptyLines: true`などのオプションがパフォーマンスに影響します。
    *   UIのレンダリングは、`previewData`の更新時に行われます。`handleUpdateRow`などで多数の行を同時に更新すると、再レンダリングの頻度が高くなる可能性があります。
    *   `DialogContent`内のテーブルは`overflow-y-auto`と`minWidth`が指定されており、大量のデータ表示時にスクロール可能ですが、パフォーマンスに影響を与える可能性があります。
    *   `handleExport`や`handleDownloadTemplate`は、`import("papaparse")`のように動的インポートを使用しており、初期ロード時のパフォーマンスを向上させています。
-   **セキュリティ**:
    *   `bulkManageMembers`アクション内で、`teamId`に基づいたアクセス制御や、送信されたデータに対するサーバーサイドでの厳密なバリデーションとサニタイゼーションが必須です。
    *   招待リンクの有効期限 (`expiresIn`) の設定は、セキュリティ上重要です。無期限設定は慎重に扱う必要があります。
    *   ユーザーがアップロードするCSVファイルの内容には注意が必要です。悪意のあるスクリプトなどが含まれていないかのチェックは、サーバーサイドで行うことが推奨されます。
```