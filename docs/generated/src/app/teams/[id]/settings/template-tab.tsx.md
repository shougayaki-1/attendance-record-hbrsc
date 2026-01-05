source_hash: dc0461da6dff93a91cba4bca823eb8e4
---

# src/app/teams/[id]/settings/template-tab.tsx の解説

## 1. 概要
このコンポーネントは、チーム設定画面で、特定のテンプレート（例：応答テンプレート、質問テンプレート）を一覧表示・管理するためのUIを提供します。テンプレートの追加、編集、削除を直感的に行えるように設計されています。

## 2. 設計意図と役割
このファイルは、Next.jsのApp Router環境下で、チーム固有のテンプレート管理機能を実現するためのクライアントコンポーネントです。

*   **UIコンポーネント**: テンプレートのリスト表示、追加・編集・削除の操作UI、フォーム入力部分を提供します。
*   **状態管理**: `useState`、`useOptimistic` を用いて、UIの状態（フォーム入力値、ダイアログの開閉、楽観的更新の状態）を管理します。
*   **非同期処理**: `async/await` を用いて、サーバーアクション（`onSave`, `onDelete`）を呼び出し、データの永続化を行います。
*   **最適化**: `useOptimistic` を使用することで、サーバーからの応答を待たずにUIを更新し、ユーザー体験を向上させています。
*   **レスポンシブ対応**: `useMediaQuery` を使用し、デスクトップとモバイルで異なるUI（DialogとSheet）を使い分けます。
*   **技術スタック**: React Hooks、Next.js (App Router)、shadcn/ui、lucide-react、sonner を利用しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[TemplateTab Component] --> B{isDesktop ?};
    B -- True --> C[Dialog UI];
    B -- False --> D[Sheet UI];

    C --> E[Dialog Trigger];
    D --> F[Sheet Trigger];

    E --> G[handleOpenCreate -> Set EditingItem=null, setIsOpen=true];
    F --> G;

    subgraph TemplateItem Logic
    H[TemplateItem Component] --> I{onEdit Click};
    I --> J[handleOpenEdit -> Set EditingItem=item, setIsOpen=true];
    H --> K{onDelete Click};
    K --> L[handleDelete -> confirm -> onOptimisticDelete -> toast -> onDelete (Server Action)];
    end

    subgraph Form Handling
    M[Form Element] --> N[handleInputChange];
    M --> O[handleAssist];
    M --> P[handleSave];
    P --> Q[Optimistic Update];
    Q --> R[Server Action (onSave)];
    R --> S[Router Refresh];
    end

    J --> M;
    P --> M;

    T[TemplateTab Component] --> U[Optimistic Items State];
    U --> V[Render TemplateList];
    V --> H;

    style A fill:#f9f,stroke:#333,stroke-width:2px
    style M fill:#ccf,stroke:#333,stroke-width:2px
    style H fill:#cfc,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント

*   **`TemplateItem`**:
    *   **役割**: 個別のテンプレート項目を表示し、編集・削除の操作を提供します。楽観的更新（Optimistic UI）に対応しています。
    *   **Props**:
        *   `item`: テンプレートデータ (`AnyTemplate`)
        *   `title`: 表示するタイトル
        *   `subtitle`: 表示するサブタイトル (任意)
        *   `icon`: 表示するアイコン (`LucideIcon`)
        *   `onEdit`: 編集ボタンクリック時に呼ばれるコールバック関数。編集対象の`item`を渡す。
        *   `onDelete`: 削除ボタンクリック時に呼ばれるコールバック関数。アイテムのIDを渡す。
        *   `onOptimisticDelete`: 楽観的削除実行時に呼ばれるコールバック関数。アイテムのIDを渡す。
    *   **内部ロジック**:
        *   `handleDelete`: 削除確認後、`onOptimisticDelete` を呼び出し、UIを即座に更新。その後、サーバーアクション `onDelete` を実行し、エラーハンドリングを行う。

*   **`TemplateTab`**:
    *   **役割**: テンプレートのリスト表示、追加・編集・削除のUI全体を管理するメインコンポーネント。
    *   **Props**:
        *   `teamId`: 現在のチームID。
        *   `items`: 初期表示されるテンプレートのリスト (`AnyTemplate[]`)。
        *   `icon`: リスト項目のアイコン (`LucideIcon`)。
        *   `title`: コンポーネントのタイトル（例: "応答テンプレート"）。
        *   `fields`: フォームのフィールド定義 (`FormField[]`)。
        *   `onSave`: テンプレート保存時に呼ばれるサーバーアクション。`FormData` を受け取る。
        *   `onDelete`: テンプレート削除時に呼ばれるサーバーアクション。アイテムIDを文字列で受け取る。
        *   `itemTitleKey`: `items` 内のどのキーをテンプレートのタイトルとして使用するか。
        *   `itemSubtitleKey`: `items` 内のどのキーをテンプレートのサブタイトルとして使用するか (任意)。
    *   **内部ロジック**:
        *   `optimisticItems`: `useOptimistic` を用いたテンプレートリストの状態。
        *   `handleOptimisticUpdate`: `setOptimisticItems` を `startTransition` でラップし、UIの遅延なく更新する。
        *   `handleOpenCreate`, `handleOpenEdit`: モーダル/シートの開閉と編集対象の設定を行う。
        *   `handleInputChange`, `handleAssist`: フォーム入力値やアシスト機能による値の変更を `formValues` ステートに反映させる。
        *   `handleSave`: フォーム送信時の処理。`FormData` の構築、楽観的更新の実行、サーバーアクションの呼び出し、結果に基づいたエラーハンドリングやリフレッシュを行う。
        *   **UIレンダリング**: `useMediaQuery` の結果に基づき、デスクトップでは `Dialog`、モバイルでは `Sheet` を使用してフォーム表示。

*   **`FormField` (Type)**:
    *   **役割**: フォームの各フィールドの定義。
    *   **プロパティ**: `name`, `label`, `type`, `required`, `placeholder`, `options`, `assistType`, `assistData`。

*   **`TemplateOptimisticAction` (Type)**:
    *   **役割**: 楽観的更新の各アクション（作成、更新、削除）を定義する型。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   直接的なテーブル名はコードからは特定できませんが、`items` プロパティで渡される `AnyTemplate` 型は、データベースに保存されているテンプレートデータを想定しています。`team_id` が含まれていることから、`teams` テーブルとのリレーションが示唆されます。

*   **インポートしている主要ライブラリ**:
    *   `react`: `useState`, `useEffect`, `useOptimistic`, `startTransition`
    *   `next/navigation`: `useRouter`
    *   `@/components/ui/*`: shadcn/ui のコンポーネント (`Button`, `Input`, `Label`, `Textarea`, `Sheet`, `Dialog`, `Select`)
    *   `lucide-react`: アイコン (`Plus`, `Trash2`, `LucideIcon`, `MapPin`, `Edit2`)
    *   `sonner`: 通知表示 (`toast`)
    *   `@/lib/utils`: ユーティリティ関数 (`cn`)
    *   `@/hooks/use-media-query`: カスタムフック (`useMediaQuery`)
    *   `@/types/app`: カスタム型定義 (`AnyTemplate`)

*   **依存している環境変数**:
    *   コード内からは直接依存する環境変数は確認できません。ただし、`onSave` や `onDelete` などのサーバーアクションは、環境変数（例: Supabaseクライアントキー、URLなど）に依存する可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点

*   **セキュリティ**:
    *   **サーバーアクションの重要性**: データの保存・削除は、`onSave` および `onDelete` というサーバーアクション（またはそれに準ずるAPIルート）を通して行われることが想定されます。これらのサーバーアクション側で、適切な認証・認可（例: ログインユーザーのみ、チームメンバーのみが操作可能か）を実装することが極めて重要です。
    *   **入力値のバリデーション**: クライアントサイドでの `required` 属性や `errors` による表示はありますが、**サーバーサイドでの厳密なバリデーションは必須**です。`FormData` の内容をサーバーアクション側で検証してください。
    *   **楽観的更新の整合性**: 楽観的更新はUIUXを向上させますが、サーバー側の状態と乖離する可能性があります。サーバーアクションの実行結果（成功・失敗）を正確にハンドリングし、必要に応じてUIをサーバーの状態に同期させる（例: `router.refresh()`）ことが重要です。

*   **パフォーマンス**:
    *   **楽観的更新**: ユーザー操作に対する即時的なUIフィードバックを提供し、体感速度を向上させています。
    *   **`startTransition`**: UIの更新（`setOptimisticItems`）をトランジションとして扱い、メインスレッドのブロッキングを防ぎます。
    *   **`router.refresh()`**: サーバーアクション実行後に `router.refresh()` を呼び出すことで、サーバーから最新のデータを取得し、UIの整合性を保ちます。ただし、頻繁なリフレッシュはパフォーマンスに影響を与える可能性があるため、本当に必要な場合に限定することが望ましいです。
    *   **データ取得**: `items` はpropsとして渡されており、このコンポーネント自身が直接データをフェッチするわけではありません。親コンポーネントまたはルートセグメントで効率的にデータを取得・キャッシュすることがパフォーマンスの鍵となります。
    *   **`useMediaQuery`**: クライアントサイドで一度だけ評価されるため、パフォーマンスへの影響は限定的です。