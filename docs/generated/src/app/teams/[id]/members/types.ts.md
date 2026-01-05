```markdown
---
source_hash: aefb119c1f3c591c04458824fb208deb
---

# src/app/teams/[id]/members/types.ts の解説

## 1. 概要
このファイルは、チームメンバー管理画面で利用されるデータ構造を定義しています。
画面表示に必要なチームメンバー、グループ、およびユーザー関連の型定義が含まれています。
また、UIの応答性を高めるための乐观的更新（Optimistic UI）用の型も定義しています。

## 2. 設計意図と役割
このファイルは、`src/app/teams/[id]/members/` ディレクトリ配下のコンポーネントやロジックで共有される型定義を集約することを目的としています。
これにより、コードの一貫性を保ち、型安全性を向上させます。
Supabaseから取得するデータ構造をラップし、アプリケーション固有の型に変換することで、ビジネスロジックとデータアクセス層の分離を促進します。
また、Optimistic UIのためのアクション型を定義することで、UIの更新処理を効率化します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[src/app/teams/[id]/members/types.ts] --> B{Type Definitions};
    B --> C[TableMember Type];
    B --> D[TableGroup Type];
    B --> E[MemberWithGroups Type];
    B --> F[TeamUser Type];
    B --> G[MembersPageProps Type];
    B --> H[MemberOptimisticAction Type];
    B --> I[GroupOptimisticAction Type];

    C -- Extends --> J[Database['public']['Tables']['members']['Row']];
    D -- Extends --> K[Database['public']['Tables']['groups']['Row']];
    E -- Combines --> C;
    E --> L[group_ids: string[]];
    F --> M[id: string];
    F --> N[name: string];
    F --> O[email: string | null];
    F --> P[role: Database['public']['Enums']['admin_role'] | 'general'];
    F --> Q[is_parent: boolean];
    F --> R[is_pending?: boolean];
    F --> S[claim_code?: string | null];

    G -- Contains --> T[teamId: string];
    G -- Contains --> U[initialGroups: TableGroup[]];
    G -- Contains --> V[initialMembers: MemberWithGroups[]];
    G -- Contains --> W[initialTeamUsers: TeamUser[]];
    G -- Contains --> X[gradeConfig: GradeConfig[]];
    G -- Contains --> Y[teamCategory: Database['public']['Enums']['team_category']];
    G -- Contains --> Z[fMonth: number];
    G -- Contains --> AA[fDay: number];

    H -- Union --> AB[create Action];
    H -- Union --> AC[update Action];
    H -- Union --> AD[delete Action];
    H -- Union --> AE[archive Action];
    AB --> AF[member: UnifiedMember];
    AC --> AG[member: UnifiedMember];
    AD --> AH[id: string];
    AE --> AI[id: string];

    I -- Union --> AJ[create Action];
    I -- Union --> AK[update Action];
    I -- Union --> AL[delete Action];
    AJ --> AM[group: TableGroup];
    AK --> AN[group: TableGroup];
    AL --> AO[id: string];
```

## 4. 主要な関数・コンポーネント

*   **`TableMember`**:
    *   役割: Supabaseの`members`テーブルの1行分のデータ構造を表します。
    *   入出力: `Database['public']['Tables']['members']['Row']` 型を基に定義されます。
*   **`TableGroup`**:
    *   役割: Supabaseの`groups`テーブルの1行分のデータ構造を表します。
    *   入出力: `Database['public']['Tables']['groups']['Row']` 型を基に定義されます。
*   **`MemberWithGroups`**:
    *   役割: `TableMember`に、そのメンバーが所属するグループのIDリスト(`group_ids`)を追加した構造です。
    *   入出力: `TableMember` と `group_ids: string[]` の組み合わせ。
*   **`TeamUser`**:
    *   役割: チームに関連するユーザーの情報を表します。認証連携の有無によって`id`が`UserID`または`MemberID`となります。
    *   入出力:
        *   `id`: string (UserID or MemberID)
        *   `name`: string
        *   `email`: string | null
        *   `role`: `Database['public']['Enums']['admin_role']` | `'general'`
        *   `is_parent`: boolean
        *   `is_pending?`: boolean (Optional)
        *   `claim_code?`: string | null (Optional)
*   **`MembersPageProps`**:
    *   役割: チームメンバー管理ページ（`/teams/[id]/members`）が初期表示時に必要とする全てのデータを含みます。
    *   入出力:
        *   `teamId`: string
        *   `initialGroups`: `TableGroup[]`
        *   `initialMembers`: `MemberWithGroups[]`
        *   `initialTeamUsers`: `TeamUser[]`
        *   `gradeConfig`: `GradeConfig[]`
        *   `teamCategory`: `Database['public']['Enums']['team_category']`
        *   `fMonth`: number
        *   `fDay`: number
*   **`MemberOptimisticAction`**:
    *   役割: UI上でのメンバー操作（作成、更新、削除、アーカイブ）における乐观的更新（Optimistic UI）のためのアクション型です。
    *   入出力:
        *   `{ type: "create"; member: UnifiedMember }`
        *   `{ type: "update"; member: UnifiedMember }`
        *   `{ type: "delete"; id: string }`
        *   `{ type: "archive"; id: string }`
*   **`GroupOptimisticAction`**:
    *   役割: UI上でのグループ操作（作成、更新、削除）における乐观的更新（Optimistic UI）のためのアクション型です。
    *   入出力:
        *   `{ type: "create"; group: TableGroup }`
        *   `{ type: "update"; group: TableGroup }`
        *   `{ type: "delete"; id: string }`

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   `public.members`: チームメンバーに関する情報。
    *   `public.groups`: グループに関する情報。
    *   `public.members` および `public.groups` テーブルの `Row` 型 (`Database['public']['Tables']['members']['Row']`, `Database['public']['Tables']['groups']['Row']`)。
    *   `public.admin_role` および `public.team_category` という Enums 型。
*   **インポートしている主要ライブラリ**:
    *   `@supabase/supabase-js` (型定義: `Database`)
    *   `@/types/supabase` (Supabaseクライアントの型定義)
    *   `@/lib/grade-logic` (`GradeConfig`型)
    *   `@/types/app` (`UnifiedMember`型)
*   **依存している環境変数**:
    *   直接的な依存はありませんが、`Database`型はSupabaseプロジェクトの設定に依存します。

## 6. セキュリティ・パフォーマンス上の注意点

*   **データ整合性**: `MemberWithGroups`における`group_ids`は、`groups`テーブルとのリレーションシップが正しく保たれている必要があります。フロントエンドでの操作時に、これらの整合性を崩さないように注意が必要です。
*   **Optimistic UI**: `MemberOptimisticAction`および`GroupOptimisticAction`は、UIの応答性を向上させますが、バックエンドとの同期が失敗した場合のフォールバック処理やエラーハンドリングを適切に実装する必要があります。
*   **型定義の更新**: Supabaseのスキーマが変更された場合、`Database`型定義が更新されるため、それに追従してこれらの型定義も必要に応じて更新する必要があります。
*   **`TeamUser`の`id`**: `id`が`UserID`と`MemberID`のどちらになるかのロジックは、認証連携の状態に依存します。この型の使用箇所では、どちらのIDが期待されているかを明確に意識する必要があります。
*   **`UnifiedMember`**: `MemberOptimisticAction`で利用される`UnifiedMember`型は、`src/types/app`で定義されており、アプリケーション全体でのメンバー表現を統一するための型です。その構造と制約を理解しておくことが重要です。
```