```markdown
source_hash: bdd2395fec0af5594aa2068aab4da11b
---

# archive-members-dialog.tsx の解説

## 1. 概要
このコンポーネントは、チームメンバーの中から卒業したメンバーを特定し、一括でアーカイブするためのダイアログを提供します。ユーザーはリストからアーカイブしたいメンバーを選択し、実行ボタンを押すことで処理が完了します。

## 2. 設計意図と役割
チーム管理機能において、卒業したメンバーをアーカイブすることで、現在の活動メンバーリストを整理し、管理コストを削減することを目的としています。`src/actions/member-actions` で定義されたサーバーアクションと連携し、クライアントサイドでのUI操作とサーバーサイドでのデータ操作を分離しています。UIコンポーネントには、Radix UIのDialog、Checkbox、Avatar、Badge、およびLucide Iconsを活用し、モダンで使いやすいインターフェースを実現しています。`cn` (clsxのラッパー) を使用して、動的なクラス名の適用を効率化しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[DialogTrigger: ボタンクリック] --> B{handleOpenChange: ダイアログを開く};
    B --> C{fetchCandidates: 卒業対象メンバー取得};
    C -- API Call --> D[getArchivableMembers];
    D -- 成功 --> E[members state 更新];
    E -- デフォルト選択 --> F[selectedIds state 更新];
    D -- エラー --> G[エラー表示];
    C -- ローディング完了 --> H[UI表示切替];

    I[メンバーリスト表示] --> J{Checkbox / 行クリック};
    J --> K{toggleSelection: 選択状態切替};
    K --> L[selectedIds state 更新];
    L --> M[UI表示更新];

    N[DialogFooter: 実行するボタンクリック] --> O{handleExecute: アーカイブ処理実行};
    O -- 選択メンバー存在確認 --> P{selectedIds.size > 0?};
    P -- Yes --> Q[確認ダイアログ表示];
    Q -- OK --> R[API Call: bulkArchiveMembers];
    R -- 成功 --> S[成功メッセージ表示 & ダイアログ閉じる];
    R -- エラー --> T[エラーメッセージ表示];
    O -- No (選択メンバーなし) --> U[エラーメッセージ表示];
    O -- Cancel --> V[何もしない];

    W[DialogFooter: キャンセルボタンクリック] --> X[ダイアログ閉じる];

    subgraph Client Side
        A
        B
        C
        E
        F
        H
        I
        J
        K
        L
        M
        N
        O
        P
        Q
        U
        V
        W
        X
    end

    subgraph Server Side / Actions
        D
        R
    end
```

## 4. 主要な関数・コンポーネント
-   **`ArchiveMembersDialog({ teamId: string })`**:
    -   **役割**: 卒業メンバーをアーカイブするためのダイアログ全体を管理するReactコンポーネント。
    -   **入出力**:
        -   Props: `teamId` (string) - 対象チームのID。
        -   State:
            -   `open` (boolean): ダイアログが開いているかどうかの状態。
            -   `loading` (boolean): 卒業対象メンバーの取得中かどうか。
            -   `processing` (boolean): アーカイブ処理の実行中かどうか。
            -   `members` (ArchivableMember[]): 卒業対象として検出されたメンバーのリスト。
            -   `selectedIds` (Set<string>): 現在選択されているメンバーのIDのセット。
        -   Event Handlers:
            -   `fetchCandidates`: サーバーから卒業対象メンバーを取得する非同期関数。
            -   `handleOpenChange`: ダイアログの開閉状態を管理し、開く際にメンバー取得をトリガーする関数。
            -   `toggleSelection`: 特定メンバーの選択状態を切り替える関数。
            -   `handleExecute`: 選択されたメンバーのアーカイブ処理を実行する非同期関数。
    -   **UI Components**:
        -   `Dialog`: ダイアログの表示/非表示を管理。
        -   `DialogTrigger`: ダイアログを開くためのボタン。
        -   `DialogContent`: ダイアログの内容表示エリア。
        -   `DialogHeader`, `DialogTitle`, `DialogDescription`: ダイアログのヘッダー部分。
        -   `Checkbox`: メンバーごとの選択/非選択を切り替えるチェックボックス。
        -   `Avatar`, `AvatarImage`, `AvatarFallback`: メンバーのアバター画像を表示。
        -   `Badge`: メンバーの状態（例: 卒業済）を示すバッジ。
        -   `Button`: 操作ボタン（キャンセル、実行）。
        -   `Loader2` (Lucide Icons): ローディング表示用。
        -   `AlertCircle` (Lucide Icons): 対象メンバーがいない場合のアイコン。
        -   `GraduationCap` (Lucide Icons): タイトルやボタンのアイコン。
-   **`ArchivableMember` (type)**:
    -   **役割**: 卒業対象メンバーのデータ構造を定義するTypeScriptの型。
    -   **プロパティ**: `id`, `name`, `graduation_year`, `avatar_url`。

## 5. データモデル・依存関係
-   **利用しているSupabaseテーブル (推測)**:
    -   `members` テーブル (またはそれに相当するテーブル): メンバーのID, 名前, 卒業年度, アバターURLなどの情報を持つ。
-   **インポートしている主要ライブラリ**:
    -   `react`: Reactの useState フック。
    -   `@/actions/member-actions`: サーバーアクション (`getArchivableMembers`, `bulkArchiveMembers`)。
    -   `@/components/ui/...`: shadcn/ui のUIコンポーネント群 (Dialog, Button, Checkbox, Avatar, Badge)。
    -   `lucide-react`: アイコンコンポーネント (GraduationCap, Loader2, AlertCircle)。
    -   `sonner`: トースト通知表示ライブラリ。
    -   `@/lib/utils`: `cn` (clsxのラッパー) 関数。
-   **依存している環境変数**:
    -   特になし。APIエンドポイントや認証情報は、`actions` ディレクトリ内のサーバーアクションで管理されていると推測される。

## 6. セキュリティ・パフォーマンス上の注意点
-   **セキュリティ**:
    -   `getArchivableMembers` および `bulkArchiveMembers` のサーバーアクション内で、**実行ユーザーが対象チームのメンバーを操作する権限を持っているかどうかの認証・認可チェックが必須**です。Supabase RLS (Row Level Security) を活用することを強く推奨します。
    -   `bulkArchiveMembers` に渡される `selectedIds` について、**サーバーサイドでのバリデーションが不可欠**です。クライアントサイドのJSは容易に改変される可能性があるため、渡されたIDが実際にアーカイブ対象のメンバーIDであり、かつリクエストユーザーが操作可能であることをサーバー側で再確認する必要があります。
-   **パフォーマンス**:
    -   `fetchCandidates` では、取得するメンバー数が多い場合、パフォーマンスに影響が出る可能性があります。初期表示時には、必要最低限の情報のみをロードし、必要に応じて追加ロードするなどの工夫を検討すると良いでしょう。
    -   `selectedIds` の更新は `new Set(selectedIds)` を使って新しいSetオブジェクトを作成しており、Immutabilityを保っています。これはReactでの状態管理として適切ですが、非常に大量のメンバーを扱う場合、Set操作のオーバーヘッドに注意が必要です。
    -   `cn` (clsx) は、クラス名の結合を効率的に行うため、パフォーマンスへの影響は小さいですが、過度なクラス名の動的生成は避けるべきです。
    -   ダイアログの `max-h-[90vh]` と `overflow-y-auto` は、画面サイズに依存しない表示とスクロールを保証し、UXとパフォーマンスのバランスを取っています。
```