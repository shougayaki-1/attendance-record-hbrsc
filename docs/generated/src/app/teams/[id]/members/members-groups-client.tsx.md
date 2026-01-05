```markdown
---
source_hash: e7f270a2912d772abe1be8765cd7be3a
---

# members-groups-client.tsx の解説

## 1. 概要
このファイルは、チームメンバーとその所属グループを管理・表示するためのクライアントサイドコンポーネントです。メンバーの検索、フィルタリング、グループごとの表示、アーカイブ表示、およびメンバー・グループの追加・編集・削除機能を提供します。

## 2. 設計意図と役割
「`app/teams/[id]/members`」ルートで表示されるメンバーおよびグループ管理画面のUIロジックを担当します。
React Server Components (RSC) から受け取った初期データを基に、クライアントサイドで動的なUI更新と状態管理を行います。
特に、`useOptimistic` フックを活用し、サーバーアクションの完了を待たずにUIを即座に更新することで、ユーザー体験の向上を図っています。
これにより、メンバーの追加・更新・削除、グループの作成・更新・削除といった操作が、あたかも即座に完了したかのように見えます。
また、`Tabs`、`Sheet`、`Dialog` などのUIコンポーネントを組み合わせて、直感的で使いやすいインターフェースを実現しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[MembersGroupsClient Component] --> B{State Management};
    B --> C[Tab Selection (player/staff/all)];
    B --> D[Archive Display Toggle];
    B --> E[Group Selection];
    B --> F[Search Query];
    B --> G[Grade Filter];
    B --> H[Optimistic Member State];
    B --> I[Optimistic Group State];
    B --> J[Dialog/Sheet State];

    H --> K[MemberList Component];
    I --> L[GroupList Component];
    I --> M[MemberList Component];

    A --> N[UI Rendering];
    N --> O[Tabs Component];
    N --> P[Sheet Component for Groups];
    N --> Q[Card Component];
    Q --> R[Header Section];
    R --> S[Sync Button];
    R --> T[Invitation Manager];
    R --> U[CsvManager];
    R --> V[Add Member Button];
    R --> W[Group Selection Button (Mobile)];
    R --> X[Search Input];
    R --> Y[Grade Select];
    Q --> Z[Main Content Area];
    Z --> AA[MemberList Component];

    AA --> AB[Member Dialog (onEditMember)];
    L --> AC[Group Dialog (onEditGroup, onOpenCreateDialog)];

    A --> AD[Server Actions];
    AD --> AE[syncAllTeamMembersGroups];

    H -- Optimistic Updates --> AF[setOptimisticMembers];
    I -- Optimistic Updates --> AG[setOptimisticGroups];

    AF --> AH[MemberList Component Props];
    AG --> AI[GroupList Component Props];
    AG --> AA[MemberList Component Props];

    J --> AB;
    J --> AC;
    J --> P;
```

## 4. 主要な関数・コンポーネント
- **`MembersGroupsClient` (Component)**:
    - **役割**: チームメンバーとグループの管理画面全体をレンダリングし、状態管理とUIロジックを司る。
    - **入力**: `teamId`, `teamName`, `initialGroups`, `initialMembers`, `gradeConfig`, `teamCategory`, `fMonth`, `fDay`, `baseGraduationAge`, `invitations` (Props)
    - **出力**: UI要素
- **`useState` (React Hook)**:
    - **役割**: `currentTab`, `showArchived`, `selectedGroupId`, `searchQuery`, `filterGrade`, `isSyncing`, `isMemberDialogOpen`, `editMember`, `isGroupDialogOpen`, `editingGroup`, `isGroupSheetOpen` などのUI状態を管理する。
- **`useOptimistic` (React Hook)**:
    - **役割**: メンバーおよびグループに対する操作（作成、更新、削除、アーカイブ）のUIを、サーバーアクションの完了を待たずに即座に反映させる。
    - **入力**: 初期データ (`initialMembers`, `initialGroups`), オプティミスティック更新ロジック (state, action)
    - **出力**: オプティミスティックに更新されたstate (`optimisticMembers`, `optimisticGroups`)
- **`useMemo` (React Hook)**:
    - **役割**: `groupCounts`、`filteredMembers`、`activeMembersCount` といった、計算コストの高い値をメモ化し、パフォーマンスを最適化する。
- **`handleOptimisticMemberUpdate` / `handleOptimisticGroupUpdate` (Handler Function)**:
    - **役割**: `useOptimistic` で定義されたオプティミスティック更新ロジックを呼び出す。`startTransition` で囲み、UIの応答性を維持する。
    - **入力**: `MemberOptimisticAction` または `GroupOptimisticAction`
- **`handleCreateMember` / `handleEditMember` (Handler Function)**:
    - **役割**: メンバーダイアログの表示・非表示、および編集対象メンバーの設定を行う。
    - **入力**: `UnifiedMember` (handleEditMemberの場合)
- **`handleCreateGroup` (Handler Function)**:
    - **役割**: グループダイアログの表示・非表示、および編集対象グループの設定を行う。
    - **入力**: `Group` (handleEditGroupの場合)
- **`handleSyncGroups` (Async Handler Function)**:
    - **役割**: `syncAllTeamMembersGroups` サーバーアクションを呼び出し、全メンバーのグループ所属を再計算する。
    - **入力**: `teamId`
    - **出力**: `toast` によるフィードバック
- **`GroupList` (Component)**:
    - **役割**: グループのリストを表示し、グループ選択、アーカイブ表示切り替え、グループ作成・編集機能を提供する。
    - **入力**: `groups`, `selectedGroupId`, `onSelectGroup`, `teamId`, `totalActiveMembers`, `showArchived`, `groupCounts`, `onToggleArchived`, `onOpenCreateDialog`, `onEditGroup`, `onOptimisticUpdate` (Props)
- **`MemberList` (Component)**:
    - **役割**: フィルタリング・ソートされたメンバーリストを表示し、メンバー編集機能を提供する。
    - **入力**: `members`, `groups`, `teamName`, `teamCategory`, `gradeConfig`, `fMonth`, `fDay`, `onEditMember` (Props)
- **`MemberDialog` (Component)**:
    - **役割**: メンバーの新規作成または編集を行うモーダルダイアログ。
    - **入力**: `open`, `onOpenChange`, `member`, `teamId`, `teamCategory`, `gradeConfig`, `groups`, `fMonth`, `fDay`, `baseGraduationAge`, `onOptimisticUpdate` (Props)
- **`GroupDialog` (Component)**:
    - **役割**: グループの新規作成または編集を行うモーダルダイアログ。
    - **入力**: `open`, `onOpenChange`, `teamId`, `groups`, `gradeConfig`, `teamCategory`, `editingGroup`, `onOptimisticUpdate` (Props)
- **`InvitationManagerDialog` (Component)**:
    - **役割**: 招待管理モーダルダイアログを開くためのボタン。
- **`CsvManager` (Component)**:
    - **役割**: CSVインポート/エクスポート機能を提供するコンポーネント。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `groups` (Database['public']['Tables']['groups']['Row'] 型で利用)
    - (implicitly, `members` table data is processed and typed as `UnifiedMember`)
- **インポートしている主要ライブラリ**:
    - `react` (useState, useMemo, useOptimistic, startTransition)
    - `lucide-react` (UserPlus, RefreshCw, FolderOpen, Filter アイコン)
    - `sonner` (toast for notifications)
    - `@/types/app` (UnifiedMember)
    - `@/types/supabase` (Database)
    - `@/lib/constants` (MEMBER_STATUS, TEAM_CATEGORY)
    - `@/lib/grade-logic` (getGradeLabel, GradeConfig)
    - `@/components/ui/*` (Card, Button, Input, Badge, Tabs, Select, Sheet, etc. - Shadcn/UIコンポーネント)
    - `@/components/csv-manager` (CsvManager)
    - `@/components/member-dialog` (MemberDialog)
    - `./actions` (syncAllTeamMembersGroups)
    - `./group-list` (GroupList)
    - `./member-list` (MemberList)
    - `./group-dialog` (GroupDialog)
    - `./invitation-manager-dialog` (InvitationManagerDialog)
    - `@/actions/member-invite-actions` (InvitationData)
    - `./types` (MemberOptimisticAction, GroupOptimisticAction)
- **依存している環境変数**:
    - (明示的な依存関係はコード上見られないが、Supabaseクライアントの初期化などで間接的に利用されている可能性が高い)

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - `useOptimistic` の活用は、UIの即時更新によりパフォーマンス向上に寄与している。
    - `useMemo` を適切に使用し、再計算コストの高い処理（`groupCounts`, `filteredMembers`）のパフォーマンスを最適化している。
    - 大量のメンバーデータやグループデータがある場合、`MemberList` および `GroupList` コンポーネントでの仮想化（Virtualization）の検討が将来的に有効かもしれない。
- **セキュリティ**:
    - サーバーアクション (`syncAllTeamMembersGroups`) は、APIルートで実行されるため、クライアントサイドのコードでは直接的なセキュリティリスクはない。
    - SupabaseのRow Level Security (RLS) が、データアクセス権限を適切に管理していることが前提となる。
    - `confirm` ダイアログを `handleSyncGroups` で使用しているが、より洗練された確認モーダルコンポーネントの導入も検討可能。
    - 入力バリデーションは、使用されているUIコンポーネント（Input, Selectなど）や、サーバーサイドのアクションで行われることを想定する。
```