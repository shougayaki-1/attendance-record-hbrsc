```markdown
source_hash: 52f2a0726d8eb11b46fde2f94ee041ab
---

# attendance-list.tsx の解説

## 1. 概要
このコンポーネントは、イベント参加者の出欠リストと集計レポートを表示します。
ユーザーの権限に応じて、出欠ステータスの更新や確認が可能です。
リスト表示と統計表示をタブで切り替えられます。

## 2. 設計意図と役割
このコンポーネントは、Next.js App Router環境下で、イベント管理における参加者の出欠管理UIを提供します。
`useClient` ディレクティブによりクライアントサイドレンダリングを行い、`useState` による状態管理、`useOptimistic` による楽観的UI、`startTransition` による非同期処理の最適化を実装しています。
Shadcn UIのコンポーネントと `react-virtuoso` を利用することで、効率的かつ洗練されたUI/UXを実現しています。
サーバーアクション (`updateAttendance`) と連携し、データの永続化とUIの同期を行います。
`permissions.ts` の `hasRole` 関数を用いて、ロールベースのアクセス制御を実装しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[AttendanceList Component] --> B{State Management};
    B --> C[filterStatus];
    B --> D[sortOrder];
    B --> E[activeTab];
    B --> F[optimisticAttendances];

    A --> G[Optimistic Updates];
    G --> F;

    A --> H{Permission Checks};
    H --> I[canVerify];
    H --> J[canEdit];

    A --> K[Event Handlers];
    K --> L[handleUpdateStatus];
    L --> G;
    L --> M[Server Action: updateAttendance];
    M --> N[Toast Notifications];

    A --> O[Data Processing];
    O --> P[processedMembers];
    P --> Q[Filtering by filterStatus];
    P --> R[Sorting by sortOrder];

    A --> S{UI Rendering};
    S --> T[Tabs Component];
    T -- "activeTab = list" --> U[List View];
    T -- "activeTab = stats" --> V[Stats View];

    U --> W[AttendanceSummary Component];
    U --> X[TableVirtuoso];
    X -- "Data: processedMembers" --> Y[AttendanceRow Component];
    Y --> K;

    V --> Z[AttendanceStats Component];

    subgraph State
        C
        D
        E
        F
    end

    subgraph Permissions
        H
        I
        J
    end

    subgraph Data
        P
        Q
        R
    end

    subgraph Components
        W
        X
        Y
        Z
    end
```

## 4. 主要な関数・コンポーネント
- **`AttendanceList`**:
    - **役割**: イベント参加者の出欠リストと集計レポートを表示するメインコンポーネント。
    - **Props**:
        - `eventId`: イベントID (string)
        - `members`: イベントに参加するメンバーリスト (MemberForList[])
        - `initialAttendances`: 初期出欠データ (Attendance[])
        - `userRole`: 現在ログインしているユーザーのロール (Role)
        - `fMonth`: イベント開催月の数値 (number)
        - `fDay`: イベント開催日の数値 (number)
        - `gradeConfig`: 学年設定情報 (GradeConfig[])
        - `teamCategory`: チームカテゴリ (string)
    - **State**:
        - `filterStatus`: 現在選択されている出欠フィルタリング状態 ("all", ATTENDANCE_STATUS.*)
        - `sortOrder`: リストのソート順 ("name" or "grade")
        - `activeTab`: 現在アクティブなタブ ("list" or "stats")
        - `optimisticAttendances`: 楽観的更新が適用された出欠データ (Attendance[])
    - **Functions**:
        - `setOptimisticAttendances`: 楽観的UIのための出欠データ更新関数。
        - `handleUpdateStatus`: 出欠ステータス更新時のハンドラー。楽観的更新を適用し、サーバーアクションを呼び出す。
    - **Render**:
        - `Tabs`: リスト表示と統計表示の切り替え。
        - `Select` (filterStatus): 出欠ステータスでのフィルタリング。
        - `Select` (sortOrder): ソート順の選択。
        - `AttendanceSummary`: 出欠概要の表示。
        - `TableVirtuoso`: 大量のメンバーリストを効率的に表示するための仮想リストコンポーネント。
        - `AttendanceRow`: 個々のメンバーの出欠情報を表示する行コンポーネント。
        - `AttendanceStats`: 集計レポートの表示。

- **`updateAttendance` (from `@/actions/family-actions`)**:
    - **役割**: サーバーサイドで出欠ステータスを更新するサーバーアクション。
    - **入力**: `eventId`, `memberId`, `status`
    - **出力**: 更新結果 (Promise)

- **`AttendanceRow` (from `./attendance-row`)**:
    - **役割**: テーブルの各行で、メンバーの名前、出欠ステータス、備考などを表示・操作するコンポーネント。
    - **Props**: `member`, `attendance`, `userRole`, `fMonth`, `fDay`, `onUpdateStatus`
    - **Render**:
        - `Select` (attendance status): 出欠ステータスの変更。
        - 備考欄 (表示のみ、編集機能は別コンポーネントの可能性あり)。
        - 確認ボタン (COACHロールのみ表示)。

- **`AttendanceSummary` (from `./attendance-summary`)**:
    - **役割**: リスト表示の上部に、全体の出欠状況の概要を表示するコンポーネント。
    - **Props**: `eventId`, `totalMembers`, `attendances`, `userRole`

- **`AttendanceStats` (from `./attendance-stats`)**:
    - **役割**: 統計表示タブで、出欠状況の集計レポート（グラフなど）を表示するコンポーネント。
    - **Props**: `members`, `attendances`, `fMonth`, `fDay`, `gradeConfig`, `teamCategory`

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `attendances`: メンバーの出欠ステータス情報 (id, member_id, event_id, status, is_verified, note, created_at, updated_at)
    - メンバー情報 (`members` prop として渡されるデータ構造に依存)
- **インポートしている主要ライブラリ**:
    - `react`: React Hooks (useState, useOptimistic, startTransition)
    - `react-virtuoso`: 高性能な仮想リストコンポーネント
    - `sonner`: トースト通知ライブラリ
    - `lucide-react`: アイコンライブラリ
    - `@/components/ui/*`: Shadcn UIコンポーネント
    - `@/actions/family-actions`: サーバーアクション
    - `@/lib/constants`: 定数 (ATTENDANCE_STATUS, ROLES)
    - `@/lib/permissions`: 権限チェック関数 (hasRole)
    - `@/lib/grade-logic`: 学年ロジック (GradeConfig)
    - `@/types/app`: アプリケーション型定義 (Attendance, MemberForList)
    - `@/types/supabase`: Supabase型定義 (Database)
- **依存している環境変数**:
    - 特定の環境変数は直接参照されていないが、Supabaseクライアントなどの初期化に間接的に利用されている可能性がある。

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - `react-virtuoso` の採用により、大量のメンバーリスト表示時のパフォーマンスが向上しています。
    - `startTransition` の利用により、UIの応答性を保ちながら非同期処理（サーバーアクション）を実行しています。
    - `useOptimistic` により、サーバーからの応答を待たずにUIを更新し、ユーザー体験を向上させています。
- **セキュリティ**:
    - `hasRole` 関数によるロールベースのアクセス制御（例: `canVerify`, `canEdit`）が実装されており、不正な操作を防いでいます。
    - サーバーアクション (`updateAttendance`) は、クライアントサイドからの直接的なデータ変更を防ぎ、ビジネスロジックをサーバー側で一元管理するための重要な手段です。
    - 入力値のバリデーション（例: `Object.values(ATTENDANCE_STATUS).includes(newStatus as any)`）は、意図しない値の挿入を防ぐために重要です。
    - データベース操作はサーバーアクション経由で行われ、SupabaseのRow Level Security (RLS) ポリシーと組み合わせて、データの整合性とアクセス制御を強化する必要があります。
```