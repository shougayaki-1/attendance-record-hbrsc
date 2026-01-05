```markdown
---
source_hash: 532987621695a92244e5a6e1c0badf0c
---

# grade-config-editor.tsx の解説

## 1. 概要
このコンポーネントは、チームの学年設定（学年名とその基準年齢からのオフセット）を編集・管理するためのUIを提供します。プリセットの追加、手動での追加・編集・削除、ドラッグ＆ドロップによる並べ替えが可能です。

## 2. 設計意図と役割
このコンポーネントは、ユーザーがチームごとに柔軟な学年構成を定義できるようにすることを目的としています。学年構成は、特定の基準年齢（例: 幼稚園入園年齢）からのオフセットで表現され、これにより学年ごとの「生まれ年度」を自動計算できます。
- **技術スタック**:
    - **React (Next.js App Router)**: クライアントサイドレンダリングとインタラクティブなUIを実現します。`"use client"` ディレクティブにより、クライアントコンポーネントとして動作します。
    - **TypeScript**: 型安全性を確保し、開発時のエラーを減らします。
    - **Tailwind CSS (via `cn` utility)**: スタイリングを効率的に行い、レスポンシブデザインに対応します。
    - **Lucide React**: アイコンライブラリとして、UI要素に視覚的な表現を提供します。
    - **shadcn/ui**: `Button`, `Input`, `Label`, `Badge` などのUIコンポーネントを提供し、一貫性のあるデザインとアクセシビリティを実現します。
- **アーキテクチャ上の役割**:
    - ユーザー入力の受付とUI状態の管理。
    - 親コンポーネントへの学年設定のコールバック。
    - プリセットデータ (`GRADE_PRESETS`) との連携。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[GradeConfigEditor Component] --> B{Initialize State};
    B --> C[items: ConfigItem[]];
    B --> D[draggedItemIndex: number | null];
    B --> E[manualLabel: string];
    B --> F[manualOffset: string];

    A --> G[Render UI];
    G --> H[Presets Section];
    H --> I[Add Preset Button];
    I -- click --> J{addPreset Function};
    J -- updates --> C;
    J -- calls --> K[updateParent Function];

    G --> L[Base Age Setting];
    L --> M[Base Age Input];
    M -- change --> N{onChangeBaseAge Prop};
    N -- updates --> O[baseAge Prop];

    G --> P[Config Items List];
    P -- if items.length > 0 --> Q[Render Each Item];
    Q --> R[Drag Handle];
    R -- dragstart --> S[setDraggedItemIndex Function];
    R -- dragover --> T{handleDragOver Function};
    T -- updates --> C;
    T -- calls --> K;
    R -- dragend --> U[setDraggedItemIndex(null)];

    Q --> V[Offset Badge];
    Q --> W[Label Input];
    W -- change --> X{updateLabel Function};
    X -- updates --> C;
    X -- calls --> K;

    Q --> Y[Birth Year Display];
    Y -- calls --> Z[getBirthYearLabel Function];
    Z -- uses --> O;
    Z -- uses --> AA[currentFY Prop];

    Q --> AB[Remove Button];
    AB -- click --> AC{removeItem Function};
    AC -- updates --> C;
    AC -- calls --> K;

    P -- if items.length === 0 --> AD[Empty State Message];

    G --> AE[Manual Add Section];
    AE --> AF[Manual Label Input];
    AE --> AG[Manual Offset Input];
    AE --> AH[Add Button];
    AH -- click --> AI{addManualItem Function};
    AI -- checks --> AF;
    AI -- checks --> AG;
    AI -- creates --> AJ[New ConfigItem];
    AI -- updates --> C;
    AI -- resets --> AF;
    AI -- resets --> AG;
    AI -- calls --> K;

    K -- creates --> AL[GradeConfig[]];
    K -- calls --> AM[onChange Prop];
```

## 4. 主要な関数・コンポーネント
- **`GradeConfigEditor({ initialConfig, onChange, baseAge, onChangeBaseAge, currentFY })`**:
    - **役割**: 学年設定の編集UI全体を管理するメインコンポーネント。
    - **Props**:
        - `initialConfig: GradeConfig[]`: 初期学年設定の配列。
        - `onChange: (config: GradeConfig[]) => void`: 学年設定が変更された際に親コンポーネントに通知するコールバック関数。
        - `baseAge: number`: 基準となる年齢（例: 幼稚園入園年齢）。
        - `onChangeBaseAge: (age: number) => void`: 基準年齢が変更された際に親コンポーネントに通知するコールバック関数。
        - `currentFY: number`: 現在の年度（例: 2023）。
    - **State**:
        - `items: ConfigItem[]`: 現在編集中の学年設定リスト。各要素は `id`, `label`, `offset` を持つ。
        - `draggedItemIndex: number | null`: ドラッグ中のアイテムのインデックス。
        - `manualLabel: string`: 手動追加用の学年名入力値。
        - `manualOffset: string`: 手動追加用のオフセット入力値。
- **`addPreset(key: keyof typeof GRADE_PRESETS)`**:
    - **役割**: 定義済みのプリセット（幼稚園、小学校など）から学年設定を追加する。
    - **ロジック**:
        - プリセットデータ (`GRADE_PRESETS[key]`) を取得。
        - 選択されたプリセットの基準年齢 (`PRESET_BASE_AGES[key]`) を確認。
        - 新しい基準年齢が現在の `baseAge` より大きい場合、既存の `items` の `offset` を調整し、`baseAge` を更新。
        - プリセットの各項目を `items` に追加。重複するラベルはスキップ。
        - 追加後、`items` を `offset` でソートし、`updateParent` を呼び出す。
- **`addManualItem()`**:
    - **役割**: ユーザーが入力した学年名とオフセットで新しい設定項目を手動で追加する。
    - **ロジック**:
        - `manualLabel` が空、または `manualOffset` が数値でない場合は何もしない。
        - 新しい `ConfigItem` を生成。
        - `items` に追加し、`offset` でソート後、`updateParent` を呼び出す。
        - 入力フィールドをクリアする。
- **`removeItem(id: string)`**:
    - **役割**: 指定されたIDの学年設定項目を削除する。
    - **ロジック**:
        - `items` から該当IDの項目を除外し、`updateParent` を呼び出す。
- **`updateLabel(id: string, value: string)`**:
    - **役割**: 指定されたIDの学年設定項目のラベルを更新する。
    - **ロジック**:
        - `items` の該当IDの項目の `label` を更新し、`updateParent` を呼び出す。
- **`handleDragOver(e: React.DragEvent, index: number)`**:
    - **役割**: ドラッグ＆ドロップによるアイテムの並べ替え処理。
    - **ロジック**:
        - ドラッグ中のアイテム (`draggedItemIndex`) とドロップ先のアイテム (`index`) の `offset` を交換。
        - `items` 配列を再構築し、`offset` でソート。
        - `setDraggedItemIndex` でドラッグ中のインデックスを更新し、`updateParent` を呼び出す。
- **`getBirthYearLabel(offset: number)`**:
    - **役割**: 指定された `offset` に基づいて、その学年が属する年度の生まれ年を計算し、表示用の文字列を生成する。
    - **計算**: `birthFY = currentFY + offset - baseAge`
- **`updateParent(newItems: ConfigItem[])`**:
    - **役割**: `items` ステートが変更された際に、それを `GradeConfig[]` 形式に変換して `onChange` プロップ経由で親コンポーネントに通知するヘルパー関数。

## 5. データモデル・依存関係
- **`GradeConfig` 型**: `{ label: string; offset: number; }`
    - `label`: 学年名（例: 「1年生」、「高校」、「OB」）。
    - `offset`: 基準年齢からのオフセット値。正の値は基準年齢より若い年、負の値は基準年齢より古い年を意味する。
- **`ConfigItem` 型**: `{ id: string; label: string; offset: number; }`
    - UI内部で使用される、ユニークな `id` を含む `GradeConfig` の拡張型。
- **`GRADE_PRESETS`**: `lib/grade-logic` からインポートされる、定義済みの学年設定プリセットデータ。
- **`PRESET_BASE_AGES`**: コード内部で定義されている、各プリセットに対応する基準年齢。
- **`PRESET_OPTIONS`**: コード内部で定義されている、プリセット追加ボタンの表示用データ。
- **UIコンポーネント**:
    - `Button` (shadcn/ui)
    - `Input` (shadcn/ui)
    - `Label` (shadcn/ui)
    - `Badge` (shadcn/ui)
    - `Plus`, `Trash2`, `GripVertical`, `RefreshCcw`, `Calendar` (Lucide React)
- **ユーティリティ**:
    - `cn`: Tailwind CSSのクラス名を結合するためのユーティリティ。
    - `lib/utils`: `cn` などのユーティリティ関数が定義されている可能性。
    - `lib/grade-logic`: `GradeConfig` 型および `GRADE_PRESETS` が定義されている。

## 6. セキュリティ・パフォーマンス上の注意点
- **入力バリデーション**: `manualOffset` には `parseInt` を使用して数値に変換していますが、`isNaN` チェックも行っています。しかし、負の数や極端に大きい数に対する明示的なバリデーションは追加されていません。必要に応じて、入力範囲の制限を設けることを検討してください。
- **`Math.random().toString(36).substring(7)`**: `id` の生成に簡易的なランダム文字列生成を使用しています。極めて低い確率でIDの重複が発生する可能性はありますが、UIコンポーネントのキーとしては通常問題ありません。
- **パフォーマンス**:
    - `useState` の初期化関数で `sort` を実行しており、初期レンダリング時の計算コストを低減しています。
    - `updateParent` 関数で、状態変更のたびに `onChange` プロップを呼び出しています。`items` の数が多い場合や、親コンポーネントでの処理が重い場合は、デバウンスやスロットリングを検討することも考えられます。
    - `max-h-[400px] overflow-y-auto` によるスクロール領域の制限は、UIの表示パフォーマンスを維持するために有効です。
- **セキュリティ**:
    - クライアントコンポーネントであるため、機密性の高いデータ（APIキーなど）は直接ここに含めないように注意が必要です。
    - ユーザー入力 (`manualLabel`) はそのままUIに反映されるため、XSS攻撃のリスクがないか、あるいはサニタイズが必要か、アプリケーション全体のセキュリティポリシーに基づいて検討してください。現状では、学年名が直接HTMLとしてレンダリングされるわけではないため、リスクは限定的です。
```