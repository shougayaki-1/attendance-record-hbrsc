```markdown
---
source_hash: bf8ab3757983da69a886bcf2c239ad8e
---

# src/app/events/[id]/attendance-stats.tsx の解説

## 1. 概要
このコンポーネントは、イベント参加者の出欠状況を集計し、全体および学年・グループ別の統計情報を可視化します。
参加者の出欠ステータスを元に、円グラフと詳細な進捗バーで分かりやすく表示します。
イベントの詳細ページの一部として、参加状況の把握を支援します。

## 2. 設計意図と役割
このコンポーネントは、特定のイベントにおける参加者の出欠状況をユーザーに分かりやすく提供することを目的としています。
`useMemo` を活用して、props の変更がない限り再計算を行わないことでパフォーマンスを最適化しています。
`recharts` ライブラリを用いてインタラクティブな円グラフを生成し、UIコンポーネント (`Card`, `Progress`) と組み合わせて洗練されたUIを実現しています。
`ATTENDANCE_STATUS` や `TEAM_CATEGORY` といった定数を外部からインポートし、コードの可読性と保守性を高めています。
`getGradeLabel` 関数と連携し、学校イベントにおいては学年別の集計も行える柔軟性を持たせています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[AttendanceStats Component] --> B{useMemo Hook};
    B --> C{Data Initialization};
    C --> D{Attendance Status Mapping};
    D --> E{Iterate Members};
    E --> F{Count Statuses};
    F --> G{Aggregate by Grade (if SCHOOL)};
    F --> H{Aggregate by Group};
    G --> I{Prepare Pie Chart Data};
    H --> I;
    I --> J{Return Stats};
    J --> K[Render UI];
    K --> L[Overall Summary Cards];
    K --> M[Pie Chart];
    K --> N[Detailed Breakdown Table];
    N --> O{StatRow Component};
    O --> P[Render Progress Bar];

    subgraph Data Processing
        B
        C
        D
        E
        F
        G
        H
        I
        J
    end

    subgraph UI Rendering
        K
        L
        M
        N
        O
        P
    end

    style A fill:#f9f,stroke:#333,stroke-width:2px
    style B fill:#ccf,stroke:#333,stroke-width:2px
    style K fill:#ccf,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント
- **AttendanceStats**:
    - **役割**: 参加者の出欠統計情報を集計し、UIとして表示するReactコンポーネント。
    - **入出力**:
        - **Props**:
            - `members`: `MemberForList[]` - イベント参加者リスト。
            - `attendances`: `Attendance[]` - 参加者の出欠ステータスリスト。
            - `fMonth`: `number` - 集計対象月の月。
            - `fDay`: `number` - 集計対象月の日の月初。
            - `gradeConfig`: `GradeConfig[]` - 学年判定のための設定。
            - `teamCategory`: `string` - チームのカテゴリ（例: `TEAM_CATEGORY.SCHOOL`）。
        - **Returns**: JSX.Element - 出欠統計を表示するUI。

- **useMemo**:
    - **役割**: `members`, `attendances`, `fMonth`, `fDay`, `gradeConfig`, `teamCategory` のいずれかが変更された場合にのみ、統計情報の再計算を実行します。これにより、不要な再レンダリングを防ぎ、パフォーマンスを向上させます。
    - **入出力**: 統計情報オブジェクト (`{ total, counts, gradeStats, groupStats, pieData }`) を返します。

- **COLORS**:
    - **役割**: 出欠ステータスごとの表示色を定義したオブジェクト。
    - **入出力**: 各ステータスに対応する16進数カラーコード。

- **StatusKey**:
    - **役割**: `COLORS` オブジェクトのキーのみを持つ型。出欠ステータスを示す文字列リテラルの型エイリアス。
    - **入出力**: `'present' | 'absent' | 'late' | 'early_leave' | 'undecided'`

- **renderProgressBar**:
    - **役割**: 指定されたステータスデータに基づいて、進捗バーとその数値を描画します。
    - **入出力**:
        - **Props**: `{ present: number, absent: number, late: number, early_leave: number, undecided: number, total: number }`
        - **Returns**: JSX.Element - 進捗バーと数値表示。

- **StatRow**:
    - **役割**: 学年別またはグループ別の統計情報を1行で表示するUIコンポーネント。ラベル、進捗バー、欠席・未回答のサマリーを表示します。
    - **入出力**:
        - **Props**:
            - `label`: `string` - 表示するラベル（学年名やグループ名）。
            - `data`: `{ present: number, absent: number, late: number, early_leave: number, undecided: number, total: number }` - 集計データ。
        - **Returns**: JSX.Element - 1行の統計情報表示。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - このコンポーネント自体は直接Supabaseテーブルにアクセスしていませんが、`attendances` と `members` のデータは、親コンポーネントまたはAPIルートから取得されると想定されます。
    - 関連する可能性のあるテーブル: `members`, `attendances`, `groups` (members に紐づく場合)。

- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築。
    - `recharts`: グラフ描画ライブラリ (PieChart, Pie, Cell, ResponsiveContainer, Tooltip)。
    - `@/components/ui/card`: UIフレームワーク (shadcn/ui) のカードコンポーネント。
    - `@/components/ui/progress`: UIフレームワーク (shadcn/ui) の進捗バーコンポーネント。
    - `@/types/app`: アプリケーション固有の型定義 (MemberForList, Attendance)。
    - `@/lib/constants`: アプリケーション全体で使用される定数 (ATTENDANCE_STATUS, TEAM_CATEGORY)。
    - `@/lib/grade-logic`: 学年判定ロジック (`getGradeLabel`, `GradeConfig`)。

- **依存している環境変数**:
    - 本コンポーネント単体で直接依存する環境変数は見られません。しかし、親コンポーネントやデータ取得部分で、APIエンドポイントや認証情報などが使用されている可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - `useMemo` の利用により、props が変更されない限り統計計算の重複実行を防いでいます。
    - `ResponsiveContainer` を使用することで、グラフが画面サイズに応じて適切にリサイズされます。
    - データ量が多くなった場合、`members.forEach` 内の処理（特に `groupStats` の集計）がボトルネックになる可能性があります。必要に応じて、バックエンドでの集計や、データ取得時のフィルタリングを検討してください。

- **セキュリティ**:
    - **入力値のバリデーション**: `members`, `attendances`, `fMonth`, `fDay`, `gradeConfig`, `teamCategory` といった props について、親コンポーネント側で適切なバリデーションが行われていることを確認してください。特に `fMonth`, `fDay` は日付として妥当か、`teamCategory` は定義済みの値かなどをチェックすることが望ましいです。
    - **データ漏洩**: このコンポーネントは参照系ですが、表示されるデータ（特に `members` の情報）に機密情報が含まれていないか、アクセス権限管理が適切に行われているかを確認してください。
    - **XSS (クロスサイトスクリプティング)**: `label` として渡される文字列（学年名、グループ名など）に悪意のあるスクリプトが含まれていないか、サニタイズ処理を検討してください。ただし、`CardTitle` や `StatRow` の `label` が表示される箇所は、UIフレームワークやReactのデフォルトの挙動でエスケープされることが期待されます。
```