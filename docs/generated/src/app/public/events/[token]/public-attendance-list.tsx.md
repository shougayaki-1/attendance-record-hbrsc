```markdown
---
source_hash: 72bb246f53bb55cf996e913895b86bca
---

# public-attendance-list.tsx の解説

## 1. 概要
このコンポーネントは、特定のイベントに対する参加者リストを、絞り込みや並び替え機能付きで表示します。
イベント参加の状況（出席、欠席など）や、ユーザーの学年、氏名に基づいてリストを整理できます。
これにより、イベント管理者や関係者は参加状況を効率的に把握できます。

## 2. 設計意図と役割
このファイルは、イベント参加者リストをインタラクティブに表示するためのフロントエンドコンポーネントです。
**役割**:
- 参加者リストのレンダリング。
- 参加状況（`ATTENDANCE_STATUS`）によるフィルタリング。
- 参加者の学年または氏名によるソート。
- 大量のデータを効率的に表示するための仮想スクロール（`react-virtuoso`）の導入。

**技術スタック**:
- **React**: コンポーネントベースのUI構築。
- **Next.js (App Router)**: クライアントサイドレンダリング (`"use client"`)。
- **shadcn/ui**: UIコンポーネント（Select, Tableなど）の利用。
- **react-virtuoso**: 大規模リストのパフォーマンス最適化。
- **TypeScript**: 型安全性の向上。

**設計意図**:
- ユーザーがイベント参加状況を容易に確認・管理できるUIを提供する。
- 大規模な参加者リストでも、スムーズな表示と操作性を実現する。
- `ATTENDANCE_STATUS` や `gradeConfig` といった外部定義を利用し、拡張性と保守性を高める。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[PublicAttendanceList コンポーネント] --> B{状態管理};
    B --> C[filterStatus: 絞り込み状態];
    B --> D[sortOrder: 並び替え状態];

    E[Props: attendances, fMonth, fDay, gradeConfig] --> F{データフィルタリング};
    F -- filterStatus --> G[参加状況で絞り込み];
    G --> H{データソーティング};
    H -- sortOrder --> I[学年または名前で並び替え];

    I --> J[filteredAttendances];
    J --> K[react-virtuoso で仮想スクロール表示];
    K --> L[PublicAttendanceRow コンポーネント];

    M[shadcn/ui Select] --> B;
    M --> N[UI要素: 絞り込み・並び替えドロップダウン];

    subgraph UI
        N
        K
    end

    subgraph データ処理
        E
        F
        G
        H
        I
        J
    end
```

## 4. 主要な関数・コンポーネント
- **`PublicAttendanceList` (React Function Component)**:
    - **役割**: 参加者リストの表示、フィルタリング、ソート機能を提供するルートコンポーネント。
    - **入出力**:
        - **Props**:
            - `attendances`: `AttendanceItem[]` 型の参加者データ配列。
            - `fMonth`: `number` 型、フィルター対象月の数値。
            - `fDay`: `number` 型、フィルター対象日の数値。
            - `gradeConfig`: `GradeConfig[]` 型、学年設定情報。
        - **State**:
            - `filterStatus`: `string` 型、現在の絞り込み状態 ("all", "PRESENT" など)。
            - `sortOrder`: `"name" | "grade"` 型、現在の並び替え順序。
        - **Returns**: JSX 要素 (参加者リスト UI)。

- **`PublicAttendanceRow` (Imported Component)**:
    - **役割**: リスト内の個々の参加者情報を表示するコンポーネント。
    - **入出力**:
        - **Props**:
            - `member`: `PublicMember` 型、参加者メンバー情報。
            - `status`: `string` 型、参加状況。
            - `note`: `string | null` 型、備考。
            - `fMonth`: `number` 型、フィルター対象月の数値。
            - `fDay`: `number` 型、フィルター対象日の数値。
            - `gradeConfig`: `GradeConfig[]` 型、学年設定情報。

- **`react-virtuoso` (Imported Library)**:
    - **役割**: 大量のリストデータを効率的にレンダリングするための仮想スクロールコンポーネント。
    - **入出力**: `data` (表示データ), `itemContent` (各アイテムのレンダリング関数), `fixedHeaderContent` (固定ヘッダーのレンダリング関数), `components` (テーブル構造のカスタマイズ)。

- **`shadcn/ui` Select (Imported Components)**:
    - **役割**: 絞り込み条件や並び替え順序を選択するためのドロップダウンUIを提供。
    - **入出力**: `value` (現在の選択値), `onValueChange` (値変更時のコールバック関数)。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - (明示されていませんが、`PublicMember` 型や `attendances` データ構造から推測される)
        - `members` (またはそれに類するテーブル): `PublicMember` の情報 (name, graduation_year など) を格納。
        - `attendances` (またはそれに類するテーブル): イベントとメンバーの紐付け、参加状況 (`status`, `note`) を格納。

- **インポートしている主要ライブラリ**:
    - `react`: UI構築。
    - `react-virtuoso`: 仮想スクロール。
    - `@/components/ui/select`: shadcn/ui のセレクトコンポーネント。
    - `@/components/ui/table`: shadcn/ui のテーブル関連コンポーネント (ただし `Table`, `TableBody`, `TableHeader` は削除され、`TableHead`, `TableRow`, `TableCell` のみ使用)。
    - `@/lib/constants`: `ATTENDANCE_STATUS` などの定数。
    - `@/lib/grade-logic`: `GradeConfig` 型。

- **依存している環境変数**:
    - (明示されていませんが、`@/lib/constants` や `@/lib/grade-logic` の内部で利用されている可能性があります。)

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - **仮想スクロール (`react-virtuoso`)**: 大量の参加者データが表示される場合でも、DOM 要素の数を最小限に抑え、レンダリングパフォーマンスを大幅に向上させています。これは、スクロール可能な範囲に表示されている要素のみをレンダリングするためです。
    - **クライアントサイドフィルタリング/ソーティング**: `attendances` データ全体をクライアントメモリ上でフィルタリング・ソートしています。データ量が極端に多い場合（数千件以上）、メモリ使用量や処理時間が問題になる可能性があります。その場合は、サーバーサイドでのフィルタリング・ソーティングの検討が必要になります。

- **セキュリティ**:
    - **データアクセス**: このコンポーネントは `public` ディレクトリに配置されており、クライアントサイドで実行されます。APIルートなどを介して安全にデータを取得している想定ですが、取得するデータに機密情報が含まれないよう、バックエンド側で適切な認可・認証処理を行っていることが前提となります。
    - **入力バリデーション**: UI要素（Select）からの入力値 (`filterStatus`, `sortOrder`) は、TypeScriptの型定義によってある程度ガードされています。しかし、外部から直接操作される可能性のあるシナリオでは、より厳密なバリデーションが推奨されます。
```