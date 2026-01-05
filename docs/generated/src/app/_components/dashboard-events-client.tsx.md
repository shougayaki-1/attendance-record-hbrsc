```markdown
---
source_hash: ca01ee30974cf0c37bbdfe7a5caeb27e
---

# dashboard-events-client.tsx の解説

## 1. 概要
このコンポーネントは、ユーザーのダッシュボードに表示されるイベントリストを管理します。サーバーから取得したイベントと、ユーザー操作による一時的な（オプティミスティックな）イベントの追加・削除をリアルタイムに反映し、最新のイベント情報を表示します。

## 2. 設計意図と役割
このコンポーネントは、Next.jsのクライアントコンポーネントとして、ユーザーインタラクションに対する即時的なフィードバックを提供することを目的としています。
`"use client"` ディレクティブにより、ブラウザ環境でのみ実行され、`useState` や `useEffect` といったReact Hooksを利用して状態管理と副作用処理を行います。

*   **オプティミスティックUI**: ユーザーがイベントを作成または削除する操作を行った際、サーバーからの確定応答を待たずにUIを更新することで、操作の応答性を向上させます。
*   **リアルタイム更新**: カスタムイベント (`OPTIMISTIC_EVENT_ADD`, `OPTIMISTIC_EVENT_REMOVE`) を介して、他のクライアントコンポーネントやサービスからのイベント変更通知を受け取り、UIに反映させます。
*   **データ統合**: サーバーから取得した静的なイベントデータと、クライアント側で管理されるオプティミスティックなイベントデータを統合し、ソートして表示します。
*   **UIコンポーネント連携**: `Card`, `Badge`, `Clock` (Lucide React), `formatJst` (カスタムユーティリティ), `AttendanceToggle` (カスタムコンポーネント) などのUIコンポーネントやユーティリティ関数を利用して、リッチなイベント表示とインタラクションを実現します。
*   **家族メンバー連動**: `familyMembers` プロパティを通じて、イベントの対象となる家族メンバーを特定し、そのメンバーごとに出欠確認のUIを表示します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[DashboardEventsClient Component] --> B{Initialize State};
    B --> C[optimisticEvents state];
    A --> D{useEffect: Event Listeners};
    D --> E[window.addEventListener('OPTIMISTIC_EVENT_ADD')];
    D --> F[window.addEventListener('OPTIMISTIC_EVENT_REMOVE')];
    E --> G{Handle Add Event};
    G -- If event is today or later --> H[setOptimisticEvents(prev => [newEvent, ...prev])];
    F --> I{Handle Remove Event};
    I --> J[setOptimisticEvents(prev => prev.filter(item => item.id !== eventId))];
    A --> K{useEffect: Reset on initialEvents change};
    K --> L[setOptimisticEvents([])];
    A --> M[Merge and Sort Events];
    M --> N[Combine optimisticEvents and initialEvents];
    N --> O[Sort by start_at];
    O --> P[Slice top 5 events];
    P --> Q{Render Display Events};
    Q --> R{If no events};
    R -- Yes --> S[Display "No events" message];
    R -- No --> T[Loop through displayEvents];
    T --> U{For each event};
    U --> V[Check if event is optimistic];
    V --> W[Determine target children based on event criteria];
    W --> X[Render Card Component];
    X --> Y[Link to event details (if not optimistic)];
    Y --> Z[Display Event Info (Date, Title, Team Badge, Time)];
    Z --> AA{If not optimistic};
    AA -- Yes --> AB[Render Attendance Toggle for each target child];
    AA -- No --> AC[Skip Attendance Toggle];
    AB --> AD[AttendanceToggle Component];
    AC --> AE[End Loop];
```

## 4. 主要な関数・コンポーネント

*   **`DashboardEventsClient({ events: initialEvents, currentUserId, familyMembers }: Props)`**:
    *   **役割**: クライアントサイドでイベントリストの表示とインタラクションを管理するReact Functional Component。
    *   **入力**:
        *   `initialEvents`: `EventWithTeam[]` - サーバーから取得されたイベントの初期リスト。
        *   `currentUserId`: `string` - 現在ログインしているユーザーのID。
        *   `familyMembers`: `any[]` - 家族メンバーの情報リスト。イベントの対象者をフィルタリングするために使用。
    *   **出力**: JSX - レンダリングされるイベントリストUI。

*   **`useState<EventWithTeam[]>(initialEvents)`**:
    *   **役割**: オプティミスティックなイベントの変更を管理するためのReact State Hook。初期状態は空配列。
    *   **`optimisticEvents`**: オプティミスティックに操作されたイベントの配列。

*   **`useEffect(() => { ... }, [])`**:
    *   **役割**: クライアントサイドでカスタムイベントリスナーを設定・解除する。
    *   **`handleAdd`**: `OPTIMISTIC_EVENT_ADD` イベントを受け取った際のハンドラ。今日以降のイベントであれば、`optimisticEvents` に追加する。
    *   **`handleRemove`**: `OPTIMISTIC_EVENT_REMOVE` イベントを受け取った際のハンドラ。指定されたIDのイベントを `optimisticEvents` から削除する。
    *   **クリーンアップ**: コンポーネントのアンマウント時にリスナーを削除する。

*   **`useEffect(() => { setOptimisticEvents([]); }, [initialEvents])`**:
    *   **役割**: `initialEvents` (サーバーからのデータ) が更新された際に、クライアント側のオプティミスティックな状態をリセットする。

*   **`displayEvents = [...optimisticEvents, ...initialEvents].sort(...).slice(0, 5)`**:
    *   **役割**: オプティミスティックなイベントとサーバーからのイベントをマージし、開始日時順にソートして、最新の5件に絞り込んだ表示用イベントリストを生成する。

*   **`event.id.startsWith("temp-")`**:
    *   **役割**: イベントIDが "temp-" で始まるかどうかで、そのイベントがオプティミスティックな（一時的な）ものか、サーバーから確定されたものかを判定する。

*   **`familyMembers.filter(...)`**:
    *   **役割**: 各イベントに対して、そのイベントの対象となる家族メンバーをフィルタリングする。チームID、卒業年度、グループIDに基づいて判定される。

*   **`AttendanceToggle`**:
    *   **役割**: 各家族メンバーの出欠ステータスを表示・更新するためのカスタムコンポーネント。`eventId`, `memberId`, `initialStatus`, `initialNote` をプロップスとして受け取る。

*   **`formatJst(date, format)`**:
    *   **役割**: 指定された日時を指定されたフォーマット（例: "M/d", "E", "HH:mm"）で日本標準時 (JST) の文字列に変換するカスタムユーティリティ関数。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル (推測)**:
    *   `events`: イベント情報（`id`, `title`, `start_at`, `team_id` など）。
    *   `teams`: チーム情報（`id`, `name`）。`events` テーブルとリレーション。
    *   `members` / `users`: 家族メンバー（ユーザー）情報（`id`, `name`, `team_id`, `graduation_year` など）。
    *   `group_members`: メンバーとグループの関連情報。
    *   `groups`: グループ情報（`id`）。
    *   `attendances`: 出欠情報（`event_id`, `member_id`, `status`, `note`）。

*   **インポートしている主要ライブラリ**:
    *   `react`: `useState`, `useEffect`
    *   `next/link`: ページ遷移用
    *   `lucide-react`: `Clock` アイコン
    *   `@/components/ui/card`, `@/components/ui/badge`: UIコンポーネント（shadcn/ui など）
    *   `@/lib/date-utils`: `formatJst` 関数
    *   `@/app/family/attendance-toggle`: `AttendanceToggle` コンポーネント

*   **依存している環境変数**:
    *   明示的な依存関係はコードからは読み取れませんが、Supabaseクライアントや認証周りの設定がバックグラウンドで必要になる可能性があります。

*   **型定義**:
    *   `EventWithTeam`: `events` テーブルのデータに `teams` の関連情報が付加された型。
    *   `EventWithMyAttendance`: `events` テーブルのデータに、そのイベントに対する自身の出欠情報が付加された型。

## 6. セキュリティ・パフォーマンス上の注意点

*   **セキュリティ**:
    *   **オプティミスティックUIの注意点**: オプティミスティックな更新は、ユーザー体験を向上させますが、サーバーとの同期に失敗した場合にデータ不整合が発生する可能性があります。バックエンドでの厳密なバリデーションと、エラーハンドリングが重要です。
    *   **アクセス制御**: `Link` コンポーネントへの `href` 指定や、`AttendanceToggle` の表示・有効化は、ユーザーの権限やイベントの `isOptimistic` フラグに基づいて行われており、基本的なクライアントサイドでの制御がなされています。しかし、実際のデータ変更（出欠登録など）は、バックエンドAPIやSupabase RLS（Row Level Security）によって保護される必要があります。
    *   **`familyMembers` のフィルタリング**: `familyMembers` のフィルタリングロジックはクライアントサイドで行われていますが、機密性の高い情報が含まれる場合は、サーバーサイドでフィルタリングを行うか、クライアントに渡すデータ自体を適切に制限する必要があります。

*   **パフォーマンス**:
    *   **イベント数の制限**: `slice(0, 5)` により、表示されるイベント数が常に上位5件に制限されています。これにより、大量のイベントがあってもUIのレンダリングパフォーマンスは安定します。
    *   **`useMemo` / `useCallback` の検討**: `displayEvents` の生成や、イベントリストのレンダリングロジックが複雑化した場合、`useMemo` や `useCallback` を使用して不要な再計算や再レンダリングを避けることを検討してください。
    *   **リストレンダリング**: `displayEvents.map(...)` によるリストレンダリングは、Reactの標準的な方法です。`key` プロップスが適切に設定されているため、効率的な更新が行われます。
    *   **イベントリスナーのクリーンアップ**: `useEffect` のクリーンアップ関数でイベントリスナーを正しく削除することは、メモリリークを防ぎ、パフォーマンスを維持するために重要です。
```