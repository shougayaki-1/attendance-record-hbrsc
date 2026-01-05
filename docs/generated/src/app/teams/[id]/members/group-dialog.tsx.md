```markdown
---
source_hash: fefcbed156da1cb100e1c088ad879d4a
---

# src/app/teams/[id]/members/group-dialog.tsx の解説

## 1. 概要
このコンポーネントは、チーム内のグループ作成・編集を行うためのダイアログ（ポップアップウィンドウ）を提供します。
ユーザーはグループ名、親グループ、学年による自動割り当てを設定できます。
サーバーアクションとオプティミスティックUI更新を組み合わせて、スムーズな操作感を実現します。

## 2. 設計意図と役割
このファイルは、チームメンバー管理画面において、グループの階層構造を管理するためのUIコンポーネントとして機能します。
「グループ」という概念は、チーム内のメンバーを論理的に分類・整理するために不可欠です。
このコンポーネントは、React Server Components (RSC) 環境下でクライアントサイドのインタラクションを担う「Client Component」として実装されており、`"use client";` ディレクティブで明示されています。
UIフレームワークとしてTailwind CSSとshadcn/uiを利用し、API通信やデータ永続化にはSupabaseを利用することを想定しています。
オプティミスティックUIの導入により、ユーザーはサーバーからの応答を待たずにUIの更新を確認でき、操作体験を向上させています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[GroupDialog コンポーネント] --> B{props: open, onOpenChange, teamId, groups, gradeConfig, teamCategory, editingGroup, onOptimisticUpdate};
    B --> C[useState: errors];
    B --> D[Dialog コンポーネント];
    D --> E[DialogHeader: DialogTitle];
    D --> F[form: action={handleAction}];
    F --> G[input: name="teamId"];
    F --> H[input: name="id" (editingGroup時)];
    F --> I[input: name="name"];
    F --> J[Select: name="parentId"];
    F --> K[Checkbox: name="targetGradOffsets"];
    F --> L[DialogFooter: Button type="submit"];
    I --> M[Label];
    J --> N[Label];
    K --> O[Label];
    L --> P[submit];

    F -- handleAction --> Q{formData取得};
    Q --> R{バリデーション (name)};
    R -- エラー --> S[setErrors];
    R -- OK --> T[オプティミスティックUI更新];
    T --> U[onOptimisticUpdate];
    T --> V[onOpenChange(false)];
    T --> W[toast.success];
    T --> X[upsertGroup Server Action 実行];
    X -- res.error or res.fieldErrors --> Y[setErrors / toast.error];
    X -- 成功 --> Z(完了);

    subgraph Select Options
        J --> J1[SelectItem: none];
        J --> J2(parentOptions map);
    end

    subgraph Checkbox Options
        K --> K1(gradeConfig map);
    end

    style S fill:#f9f,stroke:#333,stroke-width:2px
    style Y fill:#f9f,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント
- **`GroupDialog` (React Component)**:
    - **役割**: グループ作成/編集ダイアログのUIとロジックを管理する。
    - **Props**:
        - `open`: ダイアログが開いているかどうかのboolean値。
        - `onOpenChange`: ダイアログの開閉状態が変更されたときに呼び出されるコールバック関数。
        - `teamId`: 現在のチームID。
        - `groups`: 現在のチームに所属するグループのリスト。
        - `gradeConfig`: 学年設定のコンフィグ。
        - `teamCategory`: チームのカテゴリ（例: `TEAM_CATEGORY.SCHOOL`）。
        - `editingGroup` (optional): 編集対象のグループオブジェクト。nullまたはundefinedの場合は新規作成モード。
        - `onOptimisticUpdate`: オプティミスティックUI更新処理を呼び出すコールバック関数。
    - **State**:
        - `errors`: フォームバリデーションエラーを格納する `Record<string, string[]>`。
    - **内部関数**:
        - `handleAction(formData: FormData)`: フォーム送信時の処理。
            1. フォームデータを取得。
            2. オプティミスティックUI更新:
                - 新規作成または更新対象のグループオブジェクトを生成。
                - `onOptimisticUpdate` を呼び出し、UIの即時更新をトリガー。
                - ダイアログを閉じる (`onOpenChange(false)`)。
                - 成功メッセージを表示 (`toast.success`)。
            3. サーバーアクション (`upsertGroup`) を実行。
            4. サーバーからのエラーがあれば、`errors` stateを更新、またはエラーメッセージを表示 (`toast.error`)。

- **`upsertGroup` (Server Action)**:
    - **役割**: サーバーサイドでグループの作成または更新処理を実行する。
    - **引数**: `FormData` オブジェクト。
    - **返り値**: エラー情報 (`{ error?: string; fieldErrors?: Record<string, string[]> }`) または成功を示す値。

- **UIコンポーネント (shadcn/ui)**:
    - `Dialog`: ダイアログのコンテナ。
    - `DialogContent`: ダイアログの内容部分。
    - `DialogHeader`, `DialogTitle`: ダイアログのヘッダーとタイトル。
    - `form`: フォーム要素。`action` プロパティに `handleAction` を指定。
    - `input`: テキスト入力フィールド (`name`, `id`, `teamId`)。`defaultValue` で初期値を設定。
    - `Label`: 入力フィールドのラベル。
    - `Select`, `SelectTrigger`, `SelectContent`, `SelectItem`: 親グループ選択用のドロップダウン。
    - `Checkbox`: 学年による自動割り当て選択用のチェックボックス。
    - `Button`: フォーム送信ボタン。
    - `FormError`: エラーメッセージを表示するカスタムコンポーネント。

- **ユーティリティ関数**:
    - `cn`: Tailwind CSSクラスを結合・条件付きで適用するためのヘルパー関数。
    - `toast`: 通知メッセージを表示するためのライブラリ。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `groups`: グループ情報を格納するテーブル。`id`, `team_id`, `name`, `parent_group_id`, `target_grad_offsets`, `created_at` などのカラムを想定。
- **インポートしている主要ライブラリ**:
    - `react` (`useState`)
    - `next/navigation` (implicit, for server actions)
    - `@/components/ui/*` (shadcn/ui)
    - `sonner` (toast notifications)
    - `@/lib/utils` (`cn`)
    - `@/types/supabase` (`Database`) - Supabaseの型定義。
    - `@/lib/grade-logic` (`GradeConfig`) - 学年設定の型定義。
    - `@/lib/constants` (`TEAM_CATEGORY`) - チームカテゴリ定数。
    - `./actions` (`upsertGroup`) - グループ操作のサーバーアクション。
    - `./types` (`GroupOptimisticAction`) - オプティミスティック更新のための型。

- **依存している環境変数**:
    - 明示的な環境変数の直接的な依存は見られませんが、Supabaseクライアントの初期化には `NEXT_PUBLIC_SUPABASE_URL` および `NEXT_PUBLIC_SUPABASE_ANON_KEY` が必要となります（このファイル単体では定義されていません）。

## 6. セキュリティ・パフォーマンス上の注意点
- **バリデーション**:
    - クライアントサイドでの基本的なバリデーション（グループ名の必須入力など）と、サーバーサイドでの厳密なバリデーション（`upsertGroup` サーバーアクション内）の両方が必要です。
    - `formData.get` や `formData.getAll` で取得した値の型変換（`parseInt`）には注意が必要です。
- **オプティミスティックUI**:
    - オプティミスティック更新は、サーバーからの最終的な応答と一致するように設計する必要があります。サーバーアクションが失敗した場合、UIのロールバック処理（またはエラー表示）を適切に行う必要があります。
    - 一意な一時ID（例: `temp-group-${Date.now()}`) の生成は、競合や重複を避けるための考慮が必要です。
- **データ構造**:
    - `parent_group_id` の `null` 許容、`target_grad_offsets` の `null` 許容（空配列またはnull）など、データベーススキーマとの整合性を保つことが重要です。
- **パフォーマンス**:
    - フォーム送信時に `setErrors({})` を実行することで、以前のエラー表示をクリアしています。
    - `parentOptions` のフィルタリング (`groups.filter(g => g.id !== editingGroup?.id)`) は、自己参照による無限ループを防ぐために重要です。
    - `gradeConfig.length > 0` のチェックにより、設定がない場合の無駄なレンダリングを防いでいます。
```