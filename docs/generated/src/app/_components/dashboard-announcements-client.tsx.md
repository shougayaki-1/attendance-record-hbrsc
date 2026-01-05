```markdown
---
source_hash: 4204c912d51362801a48a3b05c0d3a51
---

# dashboard-announcements-client.tsx の解説

## 1. 概要
このコンポーネントは、ダッシュボードに表示されるお知らせリストを管理します。ユーザーが新しいお知らせを作成する際、一時的な表示（オプティミスティックUI）と実際のデータ表示を統合し、スムーズなユーザー体験を提供します。

## 2. 設計意図と役割
`DashboardAnnouncementsClient` は、サーバーサイドレンダリング (SSR) された初期お知らせリストと、クライアントサイドでのリアルタイムな更新（オプティミスティック追加・削除）を統合するためのクライアントコンポーネントです。

*   **オプティミスティックUI**: 新しいお知らせが追加された際、サーバーからの応答を待たずに即座にUIに反映させることで、ユーザーの操作感を向上させます。
*   **イベント駆動**: `window` オブジェクトを介したカスタムイベント (`OPTIMISTIC_INFO_ADD`, `OPTIMISTIC_INFO_REMOVE`) を利用して、コンポーネント間の疎結合な通信を実現しています。これにより、お知らせの追加・削除ロジックがこのコンポーネントに集約されます。
*   **状態管理**: `useState` を用いて、オプティミスティックな状態と実際のデータを管理します。
*   **データ結合とソート**: `useEffect` を使用して、初期データが変更された際にオプティミスティック状態をリセットし、常に最新のデータとオプティミスティックデータを結合して、作成日時順にソートし、最新5件を表示します。
*   **技術スタック**: React (Next.js App Router) によるクライアントコンポーネント (`"use client"`) として実装されています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[DashboardAnnouncementsClient] --> B{Props: initialAnnouncements, currentUserId};
    B --> C[useState: optimisticAnnouncements];
    A --> D[useEffect: Event Listeners];
    D --> E{OPTIMISTIC_INFO_ADD Event};
    E --> F[setOptimisticAnnouncements: Add new announcement];
    D --> G{OPTIMISTIC_INFO_REMOVE Event};
    G --> H[setOptimisticAnnouncements: Remove announcement];
    D --> I[Cleanup: Remove Event Listeners];
    A --> J[useEffect: Reset optimisticAnnouncements];
    J --> K[setOptimisticAnnouncements([])];
    A --> L[Combine and Sort Data];
    L --> M[optimisticAnnouncements + initialAnnouncements];
    M --> N{Sort by created_at (descending)};
    N --> O[Slice(0, 5)];
    O --> P[displayList];
    P --> Q{Check if displayList is empty};
    Q -- Empty --> R[Return "No new announcements" message];
    Q -- Not Empty --> S[Map displayList];
    S --> T[AnnouncementCard Component];
    T --> U[Render list of AnnouncementCard];
```

## 4. 主要な関数・コンポーネント

*   **`DashboardAnnouncementsClient`**:
    *   **役割**: ダッシュボード上のお知らせリストの表示と、オプティミスティックUIによるリアルタイム更新を管理するReactコンポーネント。
    *   **入力**:
        *   `initialAnnouncements`: `AnnouncementWithTeam[]` 型。サーバーから取得された初期のお知らせリスト。
        *   `currentUserId`: `string` 型。現在ログインしているユーザーのID。
    *   **出力**: `JSX.Element`。お知らせカードのリスト、またはお知らせがない場合のメッセージ。

*   **`useState<AnnouncementWithTeam[]>(optimisticAnnouncements)`**:
    *   **役割**: クライアントサイドでのみ管理される、一時的にお知らせリストに追加されたアイテムの状態を保持します。
    *   **入力**: `AnnouncementWithTeam[]` (初期値は空配列)。
    *   **出力**: 現在のお知らせリストの状態と、その状態を更新する関数。

*   **`useEffect(() => { ... }, [])` (イベントリスナー)**:
    *   **役割**: コンポーネントのマウント時に、カスタムイベントリスナー（`OPTIMISTIC_INFO_ADD`, `OPTIMISTIC_INFO_REMOVE`）を登録します。コンポーネントのアンマウント時には、これらのリスナーをクリーンアップします。
    *   **入力**: なし (依存配列は空)。
    *   **出力**: イベント発生時のコールバック関数。

*   **`useEffect(() => { ... }, [initialAnnouncements])` (初期化)**:
    *   **役割**: `initialAnnouncements` が変更された際に、`optimisticAnnouncements` の状態をリセットします。これにより、サーバーからのデータ更新時にオプティミスティックな表示が残らないようにします。
    *   **入力**: `initialAnnouncements` (依存配列)。
    *   **出力**: `setOptimisticAnnouncements([])` による状態リセット。

*   **`displayList`**:
    *   **役割**: オプティミスティックなお知らせと初期お知らせを結合し、作成日時（新しい順）でソートして、表示する上位5件のリストを生成します。
    *   **入力**: `optimisticAnnouncements`, `initialAnnouncements`。
    *   **出力**: `AnnouncementWithTeam[]` 型の配列。

*   **`AnnouncementCard`**:
    *   **役割**: 個々のお知らせ情報を表示するためのUIコンポーネント。
    *   **入力**: `announcement` (`AnnouncementWithTeam`), `currentUserId` (`string`)。
    *   **出力**: 個々のお知らせカードのUI。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   このコンポーネント自体は直接Supabaseテーブルにアクセスしていません。
    *   `initialAnnouncements` は、`AnnouncementWithTeam` 型として渡されるため、`announcements` テーブルおよび関連する `teams` テーブルから取得されていると推測されます。

*   **インポートしている主要ライブラリ**:
    *   `react`: `useState`, `useEffect` フック。
    *   `@/components/announcement-card`: `AnnouncementCard` コンポーネント。
    *   `@/types/app`: `AnnouncementWithTeam` 型定義。

*   **依存している環境変数**:
    *   このコンポーネントで直接依存している環境変数は見当たりません。

## 6. セキュリティ・パフォーマンス上の注意点

*   **オプティミスティックUIの整合性**:
    *   `OPTIMISTIC_INFO_ADD` および `OPTIMISTIC_INFO_REMOVE` イベントのリスナーは、コンポーネントのライフサイクルに合わせて正しく登録・解除される必要があります。これにより、メモリリークや予期せぬ状態の競合を防ぎます。
    *   `temp-` プレフィックスを持つIDの要素には `opacity-70 pointer-events-none` クラスが適用されています。これは、まだサーバーにコミットされていない一時的なアイテムであることを視覚的に示し、ユーザーが誤って操作することを防ぐためのUI/UX上の配慮です。

*   **パフォーマンス**:
    *   `displayList` の計算（結合、ソート、スライス）は、各レンダリング時に実行されます。大量のお知らせデータが想定される場合、パフォーマンスへの影響を考慮し、必要であればメモ化（`useMemo`）や、表示件数をより厳密に制御するなどの最適化を検討することが望ましいです。
    *   `useEffect` 内の `window.addEventListener` は、グローバルなイベントバスとして機能します。イベントの命名規則（`OPTIMISTIC_INFO_ADD`, `OPTIMISTIC_INFO_REMOVE`）は、他のアプリケーションコードとの衝突を避けるために、よりユニークで限定的なものにすることが推奨されます。
    *   `initialAnnouncements` が頻繁に更新される場合、`useEffect` による `optimisticAnnouncements` のリセットがパフォーマンスに影響を与える可能性があります。

*   **データ整合性**:
    *   オプティミスティックな操作がサーバー側での実際の保存に失敗した場合、`OPTIMISTIC_INFO_REMOVE` イベントが適切に発火しないと、UI上にお知らせが残り続ける可能性があります。サーバーサイドでのバックエンド処理とクライアントサイドのイベントトリガーの連携が重要です。
```