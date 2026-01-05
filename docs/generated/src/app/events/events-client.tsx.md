source_hash: 1d0865c38a751f6c8fd18856b0956216
---

# src/app/events/events-client.tsx の解説

## 1. 概要
このコンポーネントは、イベント一覧とカレンダー表示を切り替えて表示するクライアントサイドのUIを提供します。ユーザーはチームや日付でイベントをフィルタリングし、各イベントの詳細を確認できます。

## 2. 設計意図と役割
本コンポーネントは、Next.jsのApp Router環境下で、インタラクティブなイベント表示機能を提供する責務を担います。React Server Componentsからのデータを受け取り、クライアントサイドでの動的なフィルタリング、表示モード切替、そして楽観的UI（Optimistic UI）によるスムーズな操作感を実現します。UIフレームワークとしてTailwind CSSとShadcn UIを利用し、コンポーネントベースで保守性の高いUIを構築しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Props: events, calendarEvents, teams, isTeamContext] --> B{State: filterTeamId, viewMode, selectedDate, optimisticEvents};
    B --> C{useEffect: Optimistic UI Event Listeners};
    B --> D{useEffect: Reset optimisticEvents on props change};
    C --> E[setOptimisticEvents];
    D --> E;
    A --> F[useMemo: mergedEvents = optimisticEvents + events];
    F --> G[filteredEvents = mergedEvents.filter(by filterTeamId)];
    A --> H[eventDays = calendarEvents or mergedEvents.filter(by filterTeamId, toJstDate)];
    G --> I[selectedDayEvents = filteredEvents.filter(by selectedDate)];
    B --> J[Render UI];
    J --> K{viewMode === "list" ? Render EventCard List : Render Calendar + EventCard List};
    K --> L[EventCard Component];
    L --> M[Link to /events/{id}];
    L --> N[Display Event Details: Title, Status, Team, Time, Location];
    J --> O[Header: Team Select, View Mode Tabs];
    O --> P[Select Team Logic];
    O --> Q[Tabs Logic];
    P --> B;
    Q --> B;
```

## 4. 主要な関数・コンポーネント
-   **`EventsClient({ events, calendarEvents, teams, isTeamContext })`**:
    *   **役割**: イベント一覧とカレンダー表示を切り替えるメインコンポーネント。
    *   **入力**:
        *   `events`: `EventWithMyAttendance` 型の配列。現在のユーザーが参加可能なイベント情報。
        *   `calendarEvents?`: `Partial<EventWithTeam>` 型の配列。カレンダー表示用のイベント情報（任意）。
        *   `teams`: `teams` テーブルから取得したチーム情報 (`{ id: string; name: string }[]`)。
        *   `isTeamContext?`: ブール値。チームコンテキスト内での表示かどうかを示すフラグ。
    *   **出力**: イベント表示UI。
-   **`useState` hooks**:
    *   `filterTeamId`: 現在選択されているチームID（文字列）。デフォルトは "all"。
    *   `viewMode`: 現在の表示モード ("list" または "calendar")。
    *   `selectedDate`: カレンダーで選択されている日付 (Date | undefined)。
    *   `optimisticEvents`: 楽観的UIで一時的に追加・削除されたイベントの配列。
-   **`useEffect` (Optimistic UI Event Listeners)**:
    *   `OPTIMISTIC_EVENT_ADD` および `OPTIMISTIC_EVENT_REMOVE` カスタムイベントをリッスンし、`optimisticEvents` 状態を更新する。
-   **`useEffect` (Reset Optimistic Events)**:
    *   `events` プロップが変更された際に、`optimisticEvents` をリセットする（ただし、`optimisticEvents` が空でない場合のみ）。
-   **`useMemo` (`mergedEvents`)**:
    *   `optimisticEvents` と `events` を結合したイベント配列を生成する。
-   **`filteredEvents`**:
    *   `mergedEvents` を `filterTeamId` に基づいてフィルタリングした結果。
-   **`eventDays`**:
    *   カレンダー表示のために、`calendarEvents` または `mergedEvents` からイベントの開始日を抽出し、JSTでフォーマットした配列。
-   **`selectedDayEvents`**:
    *   `filteredEvents` を `selectedDate` に基づいてフィルタリングした結果。
-   **`EventCard({ event })`**:
    *   **役割**: 個々のイベントカードを表示する子コンポーネント。
    *   **入力**: `event`: `EventWithMyAttendance` 型のイベントオブジェクト。
    *   **出力**: イベントカードUI。楽観的UIの場合はスタイルが異なる。

## 5. データモデル・依存関係
-   **利用しているSupabaseテーブル**:
    *   `teams`: チーム情報 (`id`, `name`)
    *   `events`: イベント情報 (`id`, `title`, `start_at`, `location`, `team_id` など)
    *   `attendances`: イベント参加情報 (`event_id`, `user_id`, `required`, `completed`)
-   **インポートしている主要ライブラリ**:
    *   `react`: `useState`, `useEffect`, `useMemo`
    *   `next/link`: ページ遷移
    *   `next/navigation`: (明示的なimportはないが、next/linkは内部で利用)
    *   `@/components/ui/*`: Shadcn UIコンポーネント (Calendar, Badge, Card, Select, Tabs)
    *   `lucide-react`: アイコンコンポーネント (CalendarDays, List, MapPin, Clock, CheckCircle2, AlertCircle)
    *   `@/lib/date-utils`: カスタム日付ユーティリティ関数 (`formatJst`, `isSameDayJst`, `toJstDate`)
    *   `date-fns/locale`: `ja` (日本語ロケール)
    *   `date-fns/format`: `format` (日付フォーマット関数)
-   **依存している環境変数**:
    *   明示的な環境変数の参照はコード中に見られません。

## 6. セキュリティ・パフォーマンス上の注意点
-   **楽観的UI (Optimistic UI)**: `OPTIMISTIC_EVENT_ADD` / `OPTIMISTIC_EVENT_REMOVE` イベントリスナーは、カスタムイベントとして実装されています。これらのイベントは、`window` オブジェクトを介して発行・購読されています。イベントの作成・削除処理がバックエンドで完了する前にUIを更新することで、ユーザー体験を向上させていますが、バックエンドとの状態同期に失敗した場合のリカバリメカニズム（例: エラー表示、ロールバック処理）は、このコンポーネントの責務範囲外となる可能性があります。
-   **データ取得**: `events` や `teams` といったデータは、親コンポーネント（おそらくServer Components）からPropsとして渡されることを前提としています。大量のイベントデータがある場合、Propsの受け渡しや`useMemo`による計算のオーバーヘッドに注意が必要です。
-   **リンク (`Link`)**: `EventCard` 内の `Link` コンポーネントは、`isOptimistic` フラグが `true` の場合、`href="#"` となり、`pointer-events-none` クラスが適用されます。これにより、作成中のイベントへの遷移を防ぎ、ユーザーの混乱を避けています。
-   **日付処理**: JST (日本標準時) を考慮した日付処理 (`formatJst`, `isSameDayJst`, `toJstDate`) が行われています。サーバーサイドとクライアントサイドでのタイムゾーンの不整合を防ぐために重要です。
-   **パフォーマンス**: `useMemo` は `mergedEvents` の計算をキャッシュするために使用されています。`filteredEvents` や `selectedDayEvents` も、依存関係が変わらない限り再計算されないため、パフォーマンスの最適化に寄与します。
-   **セキュリティ**: `href={isOptimistic ? "#" : \`/events/${event.id}\`}` のように、動的なURL生成時に `event.id` のサニタイズは直接行われていません。`event.id` が信頼できるソース（例: データベースID）から来ていることを前提としています。