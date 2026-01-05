```markdown
---
source_hash: 581d8285e8f0e3bdbc850a5bfff345b2
---

# attendance-row.tsx の解説

## 1. 概要
このコンポーネントは、イベント参加者リストの各行（メンバー）の出欠状況を表示・管理します。
メンバー名、出欠ステータス、メモ、そして権限に応じた操作ボタン（コーチによる確認、管理者によるステータス変更）を表示します。

## 2. 設計意図と役割
このファイルは、イベント管理画面における出欠管理機能の一部として、個々の参加者情報をテーブル形式で表示するために作成されました。
`src/components/ui/table` の `TableCell` コンポーネントを直接使用することで、柔軟なレイアウトと、外部のテーブルコンポーネント（例: `TableRow`）への依存を排除し、コンポーネントの再利用性と独立性を高めています。
`"use client"` ディレクティブにより、クライアントサイドでのインタラクティブな操作（ドロップダウンメニュー、ボタンクリック）を可能にしています。
React Server Components (RSC) 環境下で、クライアントサイドでのみ動作するコンポーネントとして設計されており、サーバーサイドレンダリングの恩恵を受けつつ、動的なUIを実現しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[AttendanceRow Component] --> B{Props: member, attendance, userRole, fMonth, fDay, onUpdateStatus};
    B --> C{Determine canVerify (COACH) and canEdit (MANAGER)};
    B --> D{Determine current status (attendance?.status || UNDECIDED)};
    C --> E{Render Table Cells};
    D --> E;
    E -- Member Info --> F[TableCell: Avatar, Name, Grade/Role];
    E -- Status Badge --> G[TableCell: Badge based on status];
    E -- Note --> H[TableCell: Memo (if exists), hidden on small screens];
    E -- Coach Verification Button --> I{Conditional Render if canVerify};
    I --> J[TableCell: CoachCheckButton];
    E -- Edit Dropdown --> K{Conditional Render if canEdit};
    K --> L[TableCell: DropdownMenu for status update];

    subgraph Rendering Logic
        E
    end

    subgraph Conditional Rendering
        I
        K
    end
```

## 4. 主要な関数・コンポーネント
- **AttendanceRow (Function Component)**:
    - **役割**: イベント参加者一人分の出欠情報をテーブルのセルとしてレンダリングする。
    - **入力 (Props)**:
        - `member: MemberForList`: 参加者基本情報（ID, 名前, アバターURL, 所属チーム, 学年など）。
        - `attendance?: Attendance`: 当該イベントの出欠情報（ステータス, メモ, 確認済みフラグなど）。オプション。
        - `userRole: Role`: 現在ログインしているユーザーのロール。
        - `fMonth: number`: 現在の年月（学年計算用）。
        - `fDay: number`: 現在の年月日（学年計算用）。
        - `onUpdateStatus: (memberId: string, newStatus: string) => void`: 出欠ステータス更新時のコールバック関数。
    - **出力**: JSX要素（`TableCell` の集合）。

- **OptimizedAvatar**:
    - **役割**: 参加者のアバター画像を効率的に表示する。
    - **依存**: `@/components/optimized-avatar`

- **Badge**:
    - **役割**: 出欠ステータスを視覚的に表示するためのバッジ。
    - **依存**: `@/components/ui/badge`

- **Button**:
    - **役割**: 操作ボタン（例: ドロップダウンメニューのトリガー）として使用。
    - **依存**: `@/components/ui/button`

- **DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger**:
    - **役割**: 管理者用の出欠ステータス変更メニューを実装。
    - **依存**: `@/components/ui/dropdown-menu`

- **TableCell**:
    - **役割**: テーブルの各セルを定義。このコンポーネントは、`TableRow` を使用せず、直接 `TableCell` を配置することで柔軟性を高めている。
    - **依存**: `@/components/ui/table`

- **MoreVertical, MessageSquare (Icons)**:
    - **役割**: 操作ボタンやメモ表示に使用されるアイコン。
    - **依存**: `lucide-react`

- **CoachCheckButton**:
    - **役割**: コーチが出欠確認を行うためのカスタムボタン。
    - **依存**: `./coach-check-button` (同ディレクトリ内のコンポーネント)

- **getGradeLabel**:
    - **役割**: メンバーの学年ラベルを生成するロジック。
    - **依存**: `@/lib/grade-logic`

- **ATTENDANCE_STATUS, ROLES, TEAM_CATEGORY**:
    - **役割**: 出欠ステータス、ロール、チームカテゴリの定義済み定数。
    - **依存**: `@/lib/constants`

- **Role, hasRole**:
    - **役割**: ユーザーロールの型定義と、ロールチェックを行う関数。
    - **依存**: `@/lib/permissions`

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: (直接的なテーブル定義はコードからは不明だが、`MemberForList` と `Attendance` 型から推測される)
    - メンバー情報 (`members` テーブルに相当)
    - 出欠情報 (`attendances` テーブルに相当)
    - 所属チーム情報 (`teams` テーブルに相当)

- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの作成
    - `lucide-react`: アイコン表示
    - `@/components/ui/*`: shadcn/ui のUIコンポーネント群 (Avatar, Badge, Button, DropdownMenu, TableCell)
    - `@/lib/*`: カスタムロジック、定数、パーミッション管理

- **依存している環境変数**: (コードからは直接参照されていないが、`OptimizedAvatar` などは画像URLを扱うため、CDN設定など間接的な依存がある可能性)

## 6. セキュリティ・パフォーマンス上の注意点
- **パーミッション**: `hasRole` 関数により、コーチとマネージャーのみが特定の操作（出欠確認、ステータス変更）を行えるように制御されています。これにより、不正な操作を防ぎます。
- **パフォーマンス**:
    - `OptimizedAvatar` の使用は、画像読み込みのパフォーマンス最適化を意図しています。
    - `TableCell` の `align-top` クラス指定は、コンテンツの配置を調整し、視覚的な一貫性を保ちます。
    - `hidden md:table-cell` クラスは、メモ欄をモバイル環境では非表示にし、画面幅が広い場合のみ表示することで、UIのレスポンシブ対応と情報過多の防止を図っています。
- **データ整合性**: `onUpdateStatus` コールバック関数を通じて、出欠ステータスの変更は親コンポーネントに委譲されており、一元的な状態管理とデータ更新ロジックの適用が期待されます。
- **クライアントサイドレンダリング**: `"use client";` ディレクティブにより、このコンポーネントはクライアントサイドでレンダリングされます。サーバーサイドでの初期レンダリングやデータ取得とは独立して動作しますが、Hydration（クライアントサイドでのUI復元）のオーバーヘッドが発生します。