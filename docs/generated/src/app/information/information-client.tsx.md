```markdown
---
source_hash: 2beaa863bbb3d8b45cd82b2f679d34ce
---

# information-client.tsx の解説

## 1. 概要
このコンポーネントは、アプリケーション内のお知らせ情報を表示・管理するためのクライアントサイドUIを提供します。
ユーザーはチームや日付で情報をフィルタリングし、リスト表示またはカレンダー表示で確認できます。
また、一時的な追加・削除操作（オプティミスティックUI）にも対応しています。

## 2. 設計意図と役割
このコンポーネントは、ユーザーがアプリケーション全体で共有されるお知らせ情報を効率的に閲覧・操作できることを目的としています。
Next.jsのApp Router環境下で、サーバーから渡されたお知らせデータ(`announcements`)とチーム情報(`teams`)を基に、インタラクティブなUIを構築します。
`useState`による状態管理、`useEffect`による副作用処理、`useMemo`によるパフォーマンス最適化、`date-fns`による日付操作、UIライブラリ（Shadcn/UI）との連携といったモダンなReact開発手法を採用しています。
オプティミスティックUIの実装により、ユーザー操作に対する即時的なフィードバックを提供し、UIの応答性を向上させています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[InformationClient Props] --> B{State Initialization};
    B --> C[filterTeamId, viewMode, selectedDate, optimisticList];
    C --> D{useEffect: Optimistic UI Listeners};
    D --> E[Event Listeners: OPTIMISTIC_INFO_ADD, OPTIMISTIC_INFO_REMOVE];
    C --> F{useEffect: Reset Optimistic List};
    F --> G[Clear optimisticList on announcements update];
    C --> H{useMemo: mergedList};
    H --> I[Combine optimisticList and announcements];
    I --> J{Filter Logic};
    J --> K[filteredList: by filterTeamId];
    K --> L[activeDays: for Calendar modifiers];
    K --> M[selectedDayList: for selectedDate];
    N[UI Rendering] --> O{viewMode === 'list'};
    O -- True --> P[Render AnnouncementCard list];
    O -- False --> Q{viewMode === 'calendar'};
    Q -- True --> R[Render Calendar and selectedDayList];
    S[User Interactions] --> T[onValueChange: setFilterTeamId, setViewMode];
    S --> U[onSelect: setSelectedDate];
    E --> C;
    P --> V[AnnouncementCard];
    R --> V;
```

## 4. 主要な関数・コンポーネント

- **`InformationClient({ announcements, teams, currentUserId }: Props)`**:
    - **役割**: 全体的なUIコンポーネント。お知らせリストやカレンダーの表示、フィルタリング、日付選択、オプティミスティックUIの管理を行う。
    - **入力**:
        - `announcements`: `AnnouncementWithTeam[]` - 表示するお知らせのリスト。
        - `teams`: `{ id: string; name: string }[]` - チーム情報のリスト。
        - `currentUserId`: `string` - 現在ログインしているユーザーのID。
    - **出力**: JSX - お知らせ情報UI。

- **`useState<string>(initialValue)`**:
    - **役割**: 選択されているチームID (`filterTeamId`)、表示モード (`viewMode`)、選択されている日付 (`selectedDate`)、オプティミスティックUIの状態 (`optimisticList`) を管理する。

- **`useEffect(callback, dependencies)`**:
    - **役割**:
        - オプティミスティックUIのイベントリスナー（`OPTIMISTIC_INFO_ADD`, `OPTIMISTIC_INFO_REMOVE`）を登録・解除する。
        - `announcements`の更新時に`optimisticList`をリセットする。
    - **副作用**: `optimisticList`の状態を更新する。

- **`useMemo(callback, dependencies)`**:
    - **役割**: `optimisticList`と`announcements`を結合した`mergedList`を生成し、再計算のコストを最適化する。

- **`filter` (Array.prototype.filter)**:
    - **役割**: `mergedList`を`filterTeamId`に基づいてフィルタリングし、`filteredList`を生成する。
    - **入力**: `mergedList`、`filterTeamId`。
    - **出力**: `filteredList`。

- **`map` (Array.prototype.map)**:
    - **役割**:
        - `filteredList`からカレンダー表示用の`activeDays`を生成する。
        - `filteredList`を`selectedDate`に基づいてフィルタリングし、`selectedDayList`を生成する。
        - `filteredList`や`selectedDayList`の各お知らせを`AnnouncementCard`コンポーネントでレンダリングする。
    - **入力**: リストデータ、日付。
    - **出力**: 変換されたリストデータ、またはレンダリングされたJSX。

- **`Calendar` (Shadcn/UI)**:
    - **役割**: 日付選択UIを提供し、お知らせがある日をハイライトする。
    - **機能**: `selected`, `onSelect`, `locale`, `modifiers`, `modifiersClassNames`プロパティを使用。

- **`Select` (Shadcn/UI)**:
    - **役割**: チームフィルタリングのドロップダウンを提供。
    - **機能**: `value`, `onValueChange`プロパティを使用。

- **`Tabs` (Shadcn/UI)**:
    - **役割**: リスト表示とカレンダー表示の切り替えを提供。
    - **機能**: `value`, `onValueChange`プロパティを使用。

- **`AnnouncementCard`**:
    - **役割**: 個々のお知らせの詳細を表示するコンポーネント。

## 5. データモデル・依存関係

- **利用しているSupabaseテーブル**:
    - (直接参照はありませんが、`announcements`データは`announcements`テーブルと`teams`テーブルなどから取得されていると推測されます。)

- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useEffect`, `useMemo`
    - `date-fns`: `format`, `isSameDay`, `parseISO`, `ja` (ロケール)
    - `lucide-react`: `CalendarDays`, `List`, `Bell` (アイコン)
    - `Shadcn/UI` (パス: `@/components/ui/*`): `Calendar`, `Select`, `SelectContent`, `SelectItem`, `SelectTrigger`, `SelectValue`, `Tabs`, `TabsList`, `TabsTrigger`
    - `@/components/announcement-card`: `AnnouncementCard`
    - `@/types/app`: `AnnouncementWithTeam` (お知らせとチーム情報を結合した型)

- **依存している環境変数**:
    - (本コードからは直接的な環境変数の利用は確認できません。ただし、`announcements`や`teams`のデータ取得にはサーバーサイドでの環境変数（APIキー、データベースURLなど）が関与している可能性があります。)

## 6. セキュリティ・パフォーマンス上の注意点

- **パフォーマンス**:
    - `useMemo`を使用して`mergedList`の計算を最適化しています。
    - `filteredList`や`selectedDayList`は、状態変化時に再計算されますが、データ量が多い場合は仮想スクロールなどの導入を検討すると良いでしょう。
    - `optimisticList`は、`announcements`の更新時にクリアされるため、データの一貫性を保ちやすくなっています。
    - `key`属性が各リストアイテムに正しく設定されており、Reactのレンダリング効率を高めています。

- **セキュリティ**:
    - クライアントサイドコンポーネント (`"use client";`) であるため、機密情報（APIキーなど）を直接ここに含めないでください。
    - `currentUserId`が渡されており、お知らせの表示や操作（例: 既読管理など）において、ユーザー固有のロジックに利用される可能性があります。これにより、ユーザー権限に基づいた表示制御などが可能になります。
    - HTMLインジェクションを防ぐため、`AnnouncementCard`コンポーネント内で表示するコンテンツ（特にユーザー生成コンテンツ）のサニタイズが適切に行われているか確認が必要です。
    - オプティミスティックUIでの一時的なデータ（`id.startsWith("temp-")`で判定）は、最終的にサーバーサイドでの永続化と検証を経て確定させる必要があります。

- **その他**:
    - `OPTIMISTIC_INFO_ADD`および`OPTIMISTIC_INFO_REMOVE`といったカスタムイベント名の文字列リテラルは、タイポを防ぐために定数化することを推奨します。
    - `window.addEventListener('OPTIMISTIC_INFO_ADD' as any, handleAdd);` の `as any` は、TypeScriptの型安全性を低下させるため、可能であればカスタムイベントの型定義を適切に行うべきです。
```