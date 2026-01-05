```markdown
source_hash: 85700932607ff1369dec831461a86a47
---

# src/app/teams/[id]/members/group-list.tsx の解説

## 1. 概要
このコンポーネントは、特定のチームに所属するグループのリストを表示し、グループの選択、作成、編集、削除などの操作を提供します。
ユーザーはグループを検索したり、アーカイブされたグループを表示したりすることもできます。
UI/UXを向上させるため、オプティミスティックUIによる即時フィードバックと、エラーハンドリングのためのトースト通知を実装しています。

## 2. 設計意図と役割
このコンポーネントは、チームメンバー管理機能におけるグループ表示と操作の中核を担います。
- **UIコンポーネント**: React Server Components (RSC) を利用するNext.jsアプリケーションの一部として、クライアントサイドでのインタラクティブなUIを提供します。
- **状態管理**: `useState` を使用して、検索クエリ、削除対象グループ、削除処理中のローディング状態などのUI状態を管理します。
- **データ取得と操作**: Supabaseから取得したグループデータを表示し、`deleteGroup` サーバーアクションを呼び出してグループ削除を行います。
- **オプティミスティックUI**: `onOptimisticUpdate` コールバックを通じて、サーバーアクションの完了を待たずにUIを更新し、ユーザー体験を向上させます。
- **UIライブラリ**: Shadcn/uiのコンポーネント（Button, Card, Input, Dialog, Badgeなど）とTailwind CSSによるスタイリングを採用し、一貫性のあるモダンなUIを実現しています。
- **アイコン**: Lucide Reactのアイコンを使用して、操作の視覚的な表現を豊かにしています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[GroupList Component] --> B{Props Initialization};
    B --> C[State Initialization: searchQuery, deleteTarget, isDeleting];
    C --> D[Filter Groups by Search Query];
    D --> E[Render Card UI];
    E --> F[Header Section];
    F --> G[CSV Group Manager Button];
    F --> H[Create Group Button];
    F --> I[Search Input];
    E --> J[Body Section: Group List Area];
    J --> K[Render "All Members" Item];
    K --> L[Render Group Items (Hierarchical)];
    L -- Search Active --> M[Render Filtered Groups];
    L -- Search Inactive --> N[Render Root Groups and Children];
    N --> O[Render Group Item Function];
    O --> P[Handle Click: Select Group];
    O --> Q[Handle Hover: Show Settings/Delete Icons];
    Q --> R[Settings Button: Call onEditGroup];
    Q --> S[Delete Button: Set deleteTarget];
    E --> T[Footer Section];
    T --> U[Archive Toggle Button];
    E --> V[Delete Confirmation Dialog];
    V --> W[Handle Delete Action];
    W --> X[Optimistic Update (if provided)];
    X --> Y[Call deleteGroup Server Action];
    Y --> Z{Server Action Result};
    Z -- Error --> AA[Show Error Toast];
    Z -- Success --> BB[Show Success Toast (Fallback)];
    Y --> CC[Update State: isDeleting];
```

## 4. 主要な関数・コンポーネント
- **`GroupList`**:
    - **役割**: グループリストの表示と操作を提供するReactコンポーネント。
    - **Props**:
        - `groups`: 表示するグループの配列。 `Database['public']['Tables']['groups']['Row']` 型。
        - `selectedGroupId`: 現在選択されているグループのID。 `string | null` 型。
        - `onSelectGroup`: グループが選択されたときに呼び出されるコールバック関数。 `(id: string | null) => void` 型。
        - `teamId`: 現在のチームID。 `string` 型。
        - `totalActiveMembers`: アクティブな全メンバー数。 `number` 型。
        - `showArchived`: アーカイブされたグループを表示するかどうか。 `boolean` 型。
        - `groupCounts`: 各グループのメンバー数（カウント）。 `Record<string, number>` 型。
        - `onToggleArchived`: アーカイブ表示のトグル時に呼び出されるコールバック関数。 `() => void` 型。
        - `onOpenCreateDialog`: グループ作成ダイアログを開くときに呼び出されるコールバック関数。 `() => void` 型。
        - `onEditGroup`: グループ編集ダイアログを開くときに、編集対象グループと共に呼び出されるコールバック関数。 `(group: Group) => void` 型。
        - `className`: コンポーネントに適用される追加のCSSクラス。 `string | undefined` 型。
        - `onOptimisticUpdate`: オプティミスティック更新を行うためのコールバック関数。 `(action: GroupOptimisticAction) => void | undefined` 型。
    - **Hooks**:
        - `useState<string>` (`searchQuery`): グループ検索フィールドの現在の値を保持。
        - `useState<{ id: string; name: string } | null>` (`deleteTarget`): 削除対象のグループ情報（IDと名前）を保持。
        - `useState<boolean>` (`isDeleting`): グループ削除処理のローディング状態を保持。
    - **`filteredGroups`**: `searchQuery` に基づいてフィルタリングされたグループの配列。
    - **`handleDelete`**:
        - **役割**: グループ削除処理を実行する非同期関数。
        - **ロジック**:
            1. `deleteTarget` が存在しない場合は早期リターン。
            2. `onOptimisticUpdate` が提供されている場合、オプティミスティック削除を実行し、UIを即時更新。
            3. `deleteGroup` サーバーアクションを呼び出し、サーバー側でグループを削除。
            4. `isDeleting` 状態を更新。
            5. サーバーアクションの結果に基づいて、成功またはエラーのトースト通知を表示。
            6. `onOptimisticUpdate` がない場合は、サーバーアクション成功後にUIを更新。
    - **`renderGroupItem`**:
        - **役割**: 個々のグループアイテムをレンダリングする関数。
        - **引数**: `g` (グループオブジェクト), `level` (ネストレベル、デフォルト0)。
        - **ロジック**:
            - グループ名、メンバー数（Badge）、設定アイコン、削除アイコンを表示。
            - 選択されているグループは `bg-primary text-white` で強調表示。
            - `group-hover:flex` を使用して、マウスオーバー時に設定・削除アイコンを表示。
            - アイコンクリック時には、`e.stopPropagation()` でイベントの伝播を阻止し、対応するコールバック（`onEditGroup`、`setDeleteTarget`）を呼び出す。
            - ネストされたグループには `ml-4 border-l-2 border-slate-100 pl-3` でインデントを適用。
    - **`isSearching`**: `searchQuery` が空でない場合に `true` となるフラグ。
    - **`rootGroups`**: `parent_group_id` が null であるトップレベルのグループ。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `groups`: グループ情報を格納。`Row` 型は `Database['public']['Tables']['groups']['Row']` として定義。`id`, `name`, `parent_group_id` などのカラムが存在すると想定。
- **インポートしている主要ライブラリ**:
    - `react`: Reactのフック (`useState`)。
    - `lucide-react`: アイコン (`FolderOpen`, `Plus`, `Trash2`, `Archive`, `Settings`, `CornerDownRight`, `Search`, `Loader2`)。
    - `sonner`: トースト通知 (`toast`)。
    - `shadcn/ui`: UIコンポーネント (`Button`, `Badge`, `Card`, `Input`, `Dialog`, `DialogContent`, `DialogDescription`, `DialogFooter`, `DialogHeader`, `DialogTitle`)。
    - `@/components/ui/button`, `@/components/ui/badge`, etc.: shadcn/uiのコンポーネントパス。
    - `@/lib/utils`: `cn` 関数（Tailwind CSSクラス結合ユーティリティ）。
    - `@/components/csv-group-manager`: CSVインポート/エクスポート機能を提供するコンポーネント。
    - `@/types/supabase`: Supabaseの型定義 (`Database`)。
    - `./actions`: サーバーアクション (`deleteGroup`)。
    - `./types`: オプティミスティックアクションの型定義 (`GroupOptimisticAction`)。
- **依存している環境変数**:
    - 直接的な環境変数の参照はこのコード片には見られません。しかし、Supabaseクライアントなどの初期化は、Next.jsの環境変数 (`.env`) に依存している可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **サーバーアクションの利用**: `deleteGroup` はサーバーアクションとして実装されており、クライアントサイドでの直接的なデータベース操作を防ぎ、セキュリティを向上させています。
- **オプティミスティックUI**: ユーザー体験の向上を目的としたオプティミスティックUIは、UIの応答性を高めます。ただし、ネットワークエラーやサーバー側での競合が発生した場合、UIとサーバーの状態に不整合が生じる可能性があります。`toast.error` でのエラー通知と、フォールバック処理（`!onOptimisticUpdate` の場合）でこれを緩和しています。
- **入力バリデーション**: グループ名のバリデーションは、このコンポーネント内では直接行われていません。グループ作成・編集時のサーバーアクションや、より上位のコンポーネントで実施されていると想定されます。
- **パフォーマンス**:
    - グループリストが非常に多い場合、`filteredGroups` や `groups.filter` の処理に時間がかかる可能性があります。大量のデータに対するパフォーマンス最適化（仮想スクロール、ページネーションなど）が、表示するグループ数に応じて検討されるべきです。
    - 描画処理はReactのレンダリングサイクルに依存します。`useMemo` などの利用は、計算コストの高い部分で検討の余地があります（現状のコードでは、`filteredGroups` の計算くらいですが、そこまで重い処理ではないため、必須ではありません）。
    - `cn` 関数の利用は、Tailwind CSSクラスの結合を効率的に行いますが、スタイルの複雑さが増すとパフォーマンスに影響を与える可能性はあります。
- **クライアントコンポーネント**: `"use client"` ディレクティブが付与されているため、このコンポーネントはクライアントサイドでレンダリング・実行されます。インタラクティブな要素（状態管理、イベントハンドラ）を持つため、クライアントコンポーネントとして適切です。