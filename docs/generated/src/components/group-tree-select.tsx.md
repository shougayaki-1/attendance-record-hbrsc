```markdown
---
source_hash: 0518eb42bf35b9667e3735cec5e528c1
---

# src/components/group-tree-select.tsx の解説

## 1. 概要
このコンポーネントは、階層化されたグループのリストをツリー形式で表示し、ユーザーがグループを選択できるようにします。
選択されたグループのIDリストを親コンポーネントに通知します。
グループがない場合は、その旨を示すメッセージが表示されます。

## 2. 設計意図と役割
このコンポーネントは、ユーザーが多数のグループの中から特定のグループを階層構造を保ったまま選択できるようにすることを目的としています。
`supabase` から取得した `groups` データを元に、ネストされたUIを動的に生成します。
`zustand` などの状態管理ライブラリと連携し、選択状態の管理を容易にするために `selectedIds` と `onChange` プロパティを提供します。
UIコンポーネントとして、`shadcn/ui` の `Checkbox` と `Label` を利用し、再利用可能で一貫性のあるデザインを実現しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Client Component: GroupTreeSelect] --> B{Props: groups, selectedIds, onChange, name};
    B --> C[buildTree Function];
    C --> D{Filter root groups};
    D --> E[Recursive addNode Function];
    E --> F[Add group and its children to result array];
    F --> G[treeItems: Array<{ group: Group; level: number }>];
    G --> H[Map over treeItems];
    H --> I{Render Group Row};
    I --> J[Conditional Icon (Folder, CornerDownRight)];
    I --> K[Checkbox Component];
    K -- onCheckedChange --> L[handleCheck Function];
    L -- Update selectedIds --> M[onChange Callback];
    I --> N[Label Component];
    N -- Click --> K;
    A --> O[Conditional Rendering: "グループがありません"];
    O -- if groups.length === 0 --> P[Render message];
```

## 4. 主要な関数・コンポーネント
- **`GroupTreeSelect` (React Function Component)**:
    - **役割**: グループのツリー構造を表示し、選択状態を管理するUIコンポーネント。
    - **Props**:
        - `groups: Group[]`: 表示するグループのリスト。各グループは `groups` テーブルの行に対応。
        - `selectedIds: string[]`: 現在選択されているグループIDの配列。
        - `onChange: (ids: string[]) => void`: 選択状態が変更されたときに呼び出されるコールバック関数。新しい選択IDの配列を引数として受け取る。
        - `name?: string`: チェックボックスの `name` 属性。フォーム送信時に使用される可能性がある。
    - **内部関数**:
        - **`buildTree()`**:
            - **役割**: フラットなグループリストを階層構造（ツリー）に変換する。
            - **処理**:
                1. `parent_group_id` が `null` または `undefined` のグループ（ルートグループ）を特定する。
                2. ルートグループから再帰的に子グループを辿り、各グループとその階層レベル（インデント用）を `result` 配列に格納する。
            - **戻り値**: `{ group: Group; level: number }[]` の配列。
        - **`handleCheck(groupId: string, checked: boolean)`**:
            - **役割**: チェックボックスの状態変更を処理し、`selectedIds` を更新する。
            - **処理**:
                - `checked` が `true` の場合、`groupId` を `selectedIds` に追加する。
                - `checked` が `false` の場合、`groupId` を `selectedIds` から削除する。
            - **引数**:
                - `groupId: string`: 操作対象のグループID。
                - `checked: boolean`: チェックボックスの新しい状態。
            - **副作用**: `onChange` コールバックを呼び出して、親コンポーネントの選択状態を更新する。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `groups` (Database['public']['Tables']['groups']['Row'] 型で参照):
        - `id`: グループの一意なID (string or UUID)。
        - `name`: グループ名 (string)。
        - `parent_group_id`: 親グループのID。ルートグループの場合は `null` (string or UUID or null)。
        - (その他、Supabaseのテーブル定義に依存するカラム)
- **インポートしている主要ライブラリ**:
    - `react`: コンポーネントの基盤。
    - `lucide-react`: アイコン (`Folder`, `CornerDownRight`) を提供。
    - `@radix-ui/react-checkbox`: チェックボックスコンポーネント（shadcn/ui経由で利用）。
    - `@radix-ui/react-label`: ラベルコンポーネント（shadcn/ui経由で利用）。
    - `clsx` (`cn`として): `tailwindcss` のクラス名を効率的に結合・条件分岐させるユーティリティ。
    - `@/lib/utils`: `cn` 関数などのユーティリティ。
    - `@/components/ui/checkbox`, `@/components/ui/label`: shadcn/ui で提供されるUIコンポーネント。
    - `@/types/supabase`: Supabaseの型定義。
- **依存している環境変数**:
    - なし。

## 6. セキュリティ・パフォーマンス上の注意点
- **データ取得**: `groups` データは、このコンポーネントの親コンポーネントで取得・管理されていることを前提としています。大量のグループデータを一度に取得・レンダリングする場合、パフォーマンスに影響を与える可能性があります。必要に応じて、仮想リストやページネーションなどの手法を検討してください。
- **再帰処理**: `buildTree` 関数内の再帰処理は、グループの階層が深すぎるとスタックオーバーフローを引き起こす可能性があります。通常、グループの階層が極端に深くなることは稀ですが、設計上の注意点として留意が必要です。
- **状態管理**: `selectedIds` の更新は `onChange` コールバックを通じて親コンポーネントに委譲されています。大量の選択更新が発生する場合、親コンポーネントでの状態管理の効率性が重要になります。
- **アクセシビリティ**: `Label` コンポーネントと `Checkbox` の `htmlFor` 属性を正しく関連付けることで、キーボード操作やスクリーンリーダーでの利用を考慮しています。`id` 属性の生成ロジック(`grp-select-${group.id}`)がユニークであることを確認してください。
```