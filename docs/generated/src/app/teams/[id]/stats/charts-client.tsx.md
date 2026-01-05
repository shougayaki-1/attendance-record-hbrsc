```markdown
---
source_hash: fcba547cdd71c29cb7f1f2ccce21660b
---

# charts-client.tsx の解説

## 1. 概要
このコンポーネントは、特定のチームのイベント参加状況と活動内容を可視化するためのグラフを表示します。学年やメンバーで絞り込み機能があり、データに基づいた洞察を提供します。

## 2. 設計意図と役割
このコンポーネントは、Next.jsのApp Routerにおけるクライアントコンポーネントとして設計されています。動的なインタラクション（フィルタリング、グラフのホバー効果など）を提供するために`"use client"`ディレクティブが付与されています。`recharts`ライブラリを使用して、出席率の推移、イベントタイプの内訳、出席数ランキングの3つのグラフをレンダリングします。これにより、チームの活動状況を直感的に把握できるようになります。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ChartsClient Component] --> B{Client-side Rendering Check};
    B -- Not Mounted --> C[Loading Spinner];
    B -- Mounted --> D[UI Rendering];
    D --> E{Data Fetching & Memoization};
    E --> F[Filtered Members & Grades];
    E --> G[Attendance Trend Data];
    E --> H[Attendance Ranking Data];
    E --> I[Event Type Data];
    F --> J[Filter Controls - Select Component];
    G --> K[Line Chart - Attendance Trend];
    H --> L[Bar Chart - Attendance Ranking];
    I --> M[Pie Chart - Event Type Breakdown];
    J --> E;
    K --> D;
    L --> D;
    M --> D;
```

## 4. 主要な関数・コンポーネント
- **`ChartsClient({ category, events, members }: Props)`**:
    - **役割**: チームの統計情報を表示するメインのクライアントコンポーネント。
    - **入力**:
        - `category`: "school" または "general" (フィルタリングの対象を決定)。
        - `events`: 表示するイベントのリスト ( `EventForStats` 型)。
        - `members`: チームメンバーのリスト ( `Member` 型)。
    - **出力**: フィルタリング機能付きの統計グラフ群。

- **`useState` Hooks**:
    - `isMounted`: コンポーネントがクライアントサイドでマウントされたかどうかを追跡。SSR時の初期レンダリングを防ぐために使用。
    - `filterGrade`: 現在選択されている学年フィルターの値 ("all" または学年名)。
    - `filterMemberId`: 現在選択されているメンバーフィルターの値 ("all" またはメンバーID)。

- **`useEffect` Hook**:
    - `setIsMounted(true)`: コンポーネントがマウントされたら `isMounted` を `true` に設定。

- **`useMemo` Hooks**:
    - `memberGrades`: `members` と `category` に基づいて、ユニークな学年リストを生成。`category` が "school" の場合のみ計算。
    - `targetMemberIds`: 現在の `filterGrade` と `filterMemberId` に基づいて、集計対象となるメンバーのIDリストを生成。
    - **集計ロジック**:
        - `eventTrendData`: イベントごとの出席率の推移を計算。
        - `attendanceData`: メンバーごとの出席数ランキング (TOP 10) を計算。
        - `eventTypeData`: イベントタイプごとの内訳を計算。
        これらのデータは `events`, `members`, `targetMemberIds` の変更時に再計算される。

- **UI Components**:
    - **`Card`, `CardContent`, `CardHeader`, `CardTitle`, `CardDescription`**: UIのカードレイアウトを提供。
    - **`Select`, `SelectContent`, `SelectItem`, `SelectTrigger`, `SelectValue`**: フィルター選択のためのドロップダウンコンポーネント。
    - **`BarChart`, `LineChart`, `PieChart`, `ResponsiveContainer`, `XAxis`, `YAxis`, `CartesianGrid`, `Tooltip`, `Legend`, `Bar`, `Line`, `Pie`, `Cell`**: `recharts` ライブラリによるグラフ描画コンポーネント。
    - **`Filter`, `TrendingUp`, `Users`, `PieIcon`, `Loader2`**: `lucide-react` によるアイコンコンポーネント。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `members`: メンバー情報 (`id`, `name`, `graduation_year` など)。
    - `events`: イベント情報 (`id`, `title`, `start_at`, `event_type` など)。
    - `attendances`: 出席情報 (`member_id`, `event_id`, `status` など)。
    (※コードから直接Supabaseへのクエリは行われていないため、これらのテーブルから取得されたデータがPropsとして渡されることを想定)

- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの基本。
    - `recharts`: グラフ描画ライブラリ。
    - `date-fns`: 日付フォーマット (`format`)。
    - `lucide-react`: アイコンライブラリ。
    - `next/ui/card`: UIカードコンポーネント (Tailwind CSSベース)。
    - `next/ui/select`: UIセレクトボックスコンポーネント (Tailwind CSSベース)。

- **依存している環境変数**:
    - コード内で直接参照されている環境変数は見当たりません。
    - ただし、UIコンポーネント (`@/components/ui/*`) やヘルパー関数 (`@/lib/grade-logic`) は、プロジェクトの環境設定に依存する可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **クライアントサイドレンダリング**:
    - `"use client"` ディレクティブにより、このコンポーネントはクライアントサイドでレンダリングされます。SSR/SSGの恩恵は受けられませんが、動的なインタラクションには必須です。
    - `isMounted` フラグと `useEffect` を使用して、初期のhydrationエラーを防ぎ、ローディング表示を適切に行っています。

- **パフォーマンス**:
    - `useMemo` を効果的に使用し、データの再計算を必要最小限に抑えています。これにより、propsの変更がない場合は、計算コストの高い集計処理がスキップされます。
    - グラフ描画には `recharts` を使用しており、`ResponsiveContainer` によって画面サイズに応じた自動リサイズが行われます。
    - 大量のデータセットの場合、グラフの描画パフォーマンスが低下する可能性があります。必要に応じて、データ取得時のページネーションや、グラフのデータポイント数を制限するなどの最適化を検討してください。

- **データバリデーション**:
    - `events` や `members` のデータ構造が期待通りでない場合、グラフの描画や集計ロジックに予期せぬエラーが発生する可能性があります。TypeScriptの型定義 (`EventForStats`, `Member`) に従ったデータが渡されることを前提としています。
    - `targetMemberIds.length === 0` の場合のゼロ除算を防ぐチェック (`if (targetMemberIds.length === 0) return { date: ..., rate: 0 };`) が `eventTrendData` の生成ロジックに含まれています。

- **UI/UX**:
    - フィルターの適用時に、関連するフィルター（例: 学年フィルター変更時にメンバーフィルターを"all"に戻す）がリセットされるロジックが実装されています。これは、ユーザーが意図しないフィルター状態になることを防ぐための配慮です。
    - PCとモバイルの両方で表示されるように、`flex-wrap` などのTailwind CSSクラスが活用されています。
```