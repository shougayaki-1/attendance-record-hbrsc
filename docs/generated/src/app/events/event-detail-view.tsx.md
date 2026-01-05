```markdown
---
source_hash: f80fc10a9a80231b792e090639fcd5cb
---

# event-detail-view.tsx の解説

## 1. 概要
このコンポーネントは、イベントの詳細情報を表示するためのUIを提供します。
画面サイズに応じて、デスクトップではSheet、モバイルではDrawer形式で表示を切り替えます。
イベントの日時、場所、説明などの基本情報に加え、カレンダーへの追加機能も提供します。

## 2. 設計意図と役割
このコンポーネントの主な目的は、ユーザーがイベントの主要な情報を素早く確認できる、インタラクティブなUIを提供することです。
`next/dynamic` や `useMediaQuery` などのNext.jsの機能と、Headless UIライブラリ（`@radix-ui/react-dialog`をラップした`shadcn/ui`のSheet/Drawer）を組み合わせて、レスポンシブでアクセシブルな表示を実現しています。
`date-fns` を用いることで、国際化に対応した日付・時刻フォーマットを実現し、`lucide-react` によるアイコン表示で視覚的な分かりやすさを向上させています。
`AddToCalendarButton` コンポーネントとの連携により、ユーザーエンゲージメントを高める機能も担います。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[EventDetailView Component] --> B{Check if event exists};
    B -- Yes --> C{Is Desktop?};
    B -- No --> D[Return null];
    C -- Yes --> E[Render Sheet Component];
    C -- No --> F[Render Drawer Component];
    E --> G[SheetContent];
    F --> H[DrawerContent];
    G --> I[SheetHeader];
    H --> J[DrawerHeader];
    I --> K[Badge & AddToCalendarButton];
    I --> L[SheetTitle & SheetDescription];
    J --> M[Badge & AddToCalendarButton];
    J --> N[DrawerTitle & DrawerDescription];
    E --> O[Content Component];
    F --> O;
    O --> P[Time Section];
    O --> Q[Location Section];
    O --> R[Description Section];
    O --> S[Meta Section];
    E --> T[SheetFooter];
    F --> U[DrawerFooter];
    T --> V[Link Button & SheetClose];
    U --> W[Link Button & DrawerClose];
```

## 4. 主要な関数・コンポーネント
- **`EventDetailView({ event, open, onOpenChange })`**:
    - **役割**: イベント詳細を表示するメインコンポーネント。画面サイズに応じてSheetまたはDrawerをレンダリングします。
    - **入力**:
        - `event`: 表示するイベントデータ。`EventType` 型または `null`。
        - `open`: コンポーネントの表示状態を制御するブール値。
        - `onOpenChange`: 表示状態が変更された際に呼び出されるコールバック関数。
    - **出力**: レンダリングされたUI要素、または `null`。

- **`Content` (内部コンポーネント)**:
    - **役割**: イベントの主要情報（日時、場所、説明）を表示する部分をまとめたJSX。
    - **入力**: `event` オブジェクトから取得したデータ。
    - **出力**: イベント詳細情報を含むJSXブロック。

- **`useMediaQuery("(min-width: 768px)")`**:
    - **役割**: 現在の画面幅が768px以上かどうかを判定するカスタムフック。
    - **入力**: メディアクエリ文字列。
    - **出力**: 条件に合致する場合 `true`、それ以外は `false` を返すブール値。

- **`format(date, formatString, options)` (date-fns)**:
    - **役割**: 指定された日付を指定されたフォーマット文字列とロケールに従って整形します。
    - **入力**:
        - `date`: フォーマットする Date オブジェクト。
        - `formatString`: フォーマットのパターン（例: "M月d日 (E)"）。
        - `options`: ロケールなどのオプション。
    - **出力**: フォーマットされた日付文字列。

- **`parseISO(isoString)` (date-fns)**:
    - **役割**: ISO 8601形式の文字列をDateオブジェクトにパースします。
    - **入力**: ISO 8601形式の日時文字列。
    - **出力**: Dateオブジェクト。

## 5. データモデル・依存関係
- **`EventType`**:
    ```typescript
    type EventType = {
        id: string;
        title: string;
        start_at: string; // ISO 8601 format
        end_at: string | null; // ISO 8601 format
        location: string | null;
        description: string | null;
        team_id: string;
        teams: { name: string };
    };
    ```
- **利用しているSupabaseテーブル**: (直接的なコードからは特定できませんが、`event` オブジェクトの構造から、`events` テーブルと `teams` テーブルがリレーションされていると推測されます。)
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築
    - `date-fns`: 日付・時刻のフォーマットとパース
    - `next/link`: クライアントサイドナビゲーション
    - `@radix-ui/react-dialog` (shadcn/ui経由): Drawer/Sheetの基盤
    - `lucide-react`: アイコン
    - `shadcn/ui` (components/ui/*): UIコンポーネント（Button, Badge, Drawer, Sheetなど）
    - `@/hooks/use-media-query`: カスタムメディアクエリフック
    - `@/components/add-to-calendar`: カレンダー追加ボタンコンポーネント
- **依存している環境変数**: (直接的なコードからは特定できませんが、`AddToCalendarButton` や `Link` のhref属性から、APIエンドポイントやルートパスに関連する環境変数を使用している可能性があります。)

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - `event` オブジェクトが `null` の場合は `null` を早期リターンすることで、不要なレンダリングを防いでいます。
    - `useMediaQuery` はクライアントサイドでのみ実行されるため、SSR時のパフォーマンスに影響はありません。
    - `date-fns` のパースとフォーマット処理は、イベントデータが多い場合や頻繁に更新される場合にパフォーマンスへの影響が考えられます。必要に応じて memoization (React.useMemo) の適用を検討してください。
- **セキュリティ**:
    - クライアントサイドでのみ実行されるコンポーネント (`"use client"`) であるため、機密性の高い情報を直接ここに含めないように注意が必要です。
    - 悪意のあるスクリプトが `description` や `location` に含まれる可能性を考慮し、必要に応じてサニタイゼーション処理を検討してください。
    - `id.slice(0, 8)` のようにIDの一部を表示していますが、これによりIDが推測されやすくなるリスクは限定的です。
```