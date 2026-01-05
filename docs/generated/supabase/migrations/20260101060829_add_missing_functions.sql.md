---
source_hash: 092a8232014c33d41650629833846609
---

# supabase/migrations/20260101060829_add_missing_functions.sql の解説

## 1. 概要
このファイルは、アプリケーションの基盤となるSupabaseデータベースに、必要な拡張機能、カスタムデータ型（ENUM）、関数、テーブル、およびそれらの制約や権限設定を定義・適用します。
これにより、チーム管理、メンバー管理、イベント管理、出欠管理などのコア機能が利用可能になります。

## 2. 設計意図と役割
このマイグレーションファイルは、Supabaseプロジェクトの初期セットアップまたは更新の一部として、アプリケーションのバックエンドロジックとデータ構造を定義することを目的としています。

-   **PostgreSQL拡張機能**: `pg_graphql`, `pg_stat_statements`, `pgcrypto`, `supabase_vault`, `uuid-ossp` などの拡張機能を導入し、GraphQL API、パフォーマンス監視、暗号化、シークレット管理、UUID生成などの機能を提供します。
-   **カスタムデータ型 (ENUM)**: `admin_role`, `attendance_status`, `member_status`, `team_category` といった列挙型を定義し、データの一貫性と可読性を向上させます。
-   **カスタム関数**: 認証（`auth.uid()`）、データ取得（`get_my_family_ids`, `get_my_team_ids`, `get_user_role_in_team`）、ビジネスロジック（`claim_member`）などを実装し、データベースサイドでの処理をカプセル化します。
-   **テーブル定義**: アプリケーションの主要なエンティティ（`teams`, `members`, `events`, `attendances`, `profiles` など）のスキーマを定義します。
-   **制約とインデックス**: 主キー、ユニーク制約、外部キー制約を定義し、データの整合性を保証します。
-   **トリガー**: 特定のイベント（例: `teams` テーブルへのINSERT）発生時に自動的に実行される関数（`handle_new_team`）を定義します。
-   **Row Level Security (RLS)**: 各テーブルに対するきめ細かなアクセス制御ポリシーを定義し、認証されたユーザーのみが適切なデータにアクセスできるようにします。
-   **権限付与**: anon, authenticated, service_role ロールに対して、スキーマ、テーブル、関数、シーケンスへのアクセス権限を付与します。

**技術スタック**:
*   PostgreSQL
*   Supabase
*   PL/pgSQL (関数、トリガー)
*   SQL

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Migration Start] --> B{Initial Settings};
    B --> C{Extension Setup};
    C --> D{ENUM Definitions};
    D --> E{Function Definitions};
    E --> F{Table Definitions};
    F --> G{Primary Keys};
    G --> H{Unique Constraints};
    H --> I{Foreign Keys};
    I --> J{Triggers};
    J --> K{RLS Policies Setup};
    K --> L{Grant Permissions};
    L --> M[Realtime Enabled];
    M --> N[Migration End];

    subgraph ENUM Definitions
        D1[admin_role]
        D2[attendance_status]
        D3[member_status]
        D4[team_category]
    end

    subgraph Function Definitions
        E1[claim_member]
        E2[get_my_family_ids]
        E3[get_my_team_ids]
        E4[get_user_role_in_team]
        E5[is_team_admin]
        E6[handle_new_team]
        E7[handle_new_user]
    end

    subgraph Table Definitions
        F1[announcement_reads]
        F2[announcement_templates]
        F3[announcements]
        F4[attendances]
        F5[description_templates]
        F6[event_templates]
        F7[events]
        F8[families]
        F9[family_invitations]
        F10[family_users]
        F11[group_members]
        F12[groups]
        F13[location_templates]
        F14[member_invitations]
        F15[members]
        F16[profiles]
        F17[push_subscriptions]
        F18[team_admins]
        F19[teams]
    end

    subgraph RLS Policies Setup
        K1[events policies]
        K2[announcements policies]
        K3[members policies]
        K4[teams policies]
        K5[attendances policies]
        K6[template policies]
        K7[group policies]
        K8[family policies]
        K9[invitation policies]
        K10[profiles policies]
        K11[push policies]
        K12[admin policies]
    end
```

## 4. 主要な関数・コンポーネント

### 関数

-   **`claim_member(p_claim_code text, p_birth_month integer)`**:
    -   **役割**: ログイン中のユーザーが所属する家族グループに、指定されたコードと誕生月を持つメンバーを紐付けます。
    -   **入力**:
        -   `p_claim_code` (text): メンバーを特定するためのコード。
        -   `p_birth_month` (integer): メンバーの誕生月 (1-12)。
    -   **出力**: `boolean` (成功時 `true`)
    -   **備考**: 認証されたユーザーの家族グループを取得し、`members` テーブルを更新します。コードの重複や不正なコード/誕生月に対して例外を発生させます。
-   **`get_my_family_ids()`**:
    -   **役割**: ログイン中のユーザーが所属するすべての家族グループのIDを取得します。
    -   **出力**: `TABLE(family_id uuid)`
    -   **備考**: `family_users` テーブルを利用します。
-   **`get_my_team_ids()`**:
    -   **役割**: ログイン中のユーザーが管理または所属するすべてのチームIDを取得します。
    -   **出力**: `SETOF uuid`
    -   **備考**: `team_admins`, `teams` (owner_id), `members` (family_id経由) テーブルを結合して取得します。
-   **`get_user_role_in_team(_team_id uuid)`**:
    -   **役割**: 特定のチームにおけるログイン中のユーザーの役割（'owner', 'admin', 'manager', 'coach', 'general', 'none'）を返します。
    -   **入力**:
        -   `_team_id` (uuid): 対象のチームID。
    -   **出力**: `text` (ユーザーの役割)
    -   **備考**: `teams` (owner), `team_admins`, `members` (family_id経由) を参照します。
-   **`is_team_admin(_team_id uuid)`**:
    -   **役割**: ログイン中のユーザーが、指定されたチームの管理者（ownerまたはteam_adminsに登録されている）であるかどうかを判定します。
    -   **入力**:
        -   `_team_id` (uuid): 対象のチームID。
    -   **出力**: `boolean`
-   **`handle_new_team()`**:
    -   **役割**: 新しいチームが作成された際に、自動的にチームのownerを`team_admins`テーブルに登録するためのトリガー関数です。
    -   **備考**: `teams` テーブルの `INSERT` トリガーとして使用されます。
-   **`handle_new_user()`**:
    -   **役割**: 新しいユーザーが認証された（`auth.users`に登録された）際に、`profiles` テーブルに初期レコードを作成するためのトリガー関数です。
    -   **備考**: Supabase Auth の `sign-up` イベントトリガーとして使用されることを想定しています。

### テーブル

-   **`announcement_reads`**: ユーザーがどの発表を読んだかの記録。
-   **`announcement_templates`**: 発表のテンプレート。
-   **`announcements`**: チームに通知される発表。
-   **`attendances`**: イベントへのメンバーの出欠記録。
-   **`description_templates`**: イベント説明のテンプレート。
-   **`event_templates`**: イベントのテンプレート。
-   **`events`**: チーム内のイベント情報。
-   **`families`**: 家族グループ。
-   **`family_invitations`**: 家族グループへの招待情報。
-   **`family_users`**: ユーザーと家族グループの関連付け。
-   **`group_members`**: グループとメンバーの関連付け。
-   **`groups`**: チーム内のグループ（例: 学年別、コース別）。
-   **`location_templates`**: 場所のテンプレート。
-   **`member_invitations`**: チームへのメンバー招待情報。
-   **`members`**: チームに所属するメンバー情報。
-   **`profiles`**: ユーザーの追加プロフィール情報。
-   **`push_subscriptions`**: Push通知のためのサブスクリプション情報。
-   **`team_admins`**: チームの管理者情報。
-   **`teams`**: チーム情報。

## 5. データモデル・依存関係

### 利用しているSupabaseテーブル

*   `public.announcement_reads`
*   `public.announcement_templates`
*   `public.announcements`
*   `public.attendances`
*   `public.description_templates`
*   `public.event_templates`
*   `public.events`
*   `public.families`
*   `public.family_invitations`
*   `public.family_users`
*   `public.group_members`
*   `public.groups`
*   `public.location_templates`
*   `public.member_invitations`
*   `public.members`
*   `public.profiles`
*   `public.push_subscriptions`
*   `public.team_admins`
*   `public.teams`
*   `auth.users` (Supabase Auth のユーザーテーブル)

### インポートしている主要ライブラリ/機能

*   `pg_catalog.set_config`
*   `pg_catalog.set_config`
*   `graphql` (拡張機能)
*   `extensions.pg_stat_statements` (拡張機能)
*   `extensions.pgcrypto` (拡張機能)
*   `vault.supabase_vault` (拡張機能)
*   `extensions.uuid-ossp` (拡張機能)
*   `auth.uid()` (Supabase Auth 関数)
*   `gen_random_uuid()` (PostgreSQL 関数)
*   `extensions.uuid_generate_v4()` (uuid-ossp 拡張機能)
*   `now()` (PostgreSQL 関数)
*   `interval` (PostgreSQL データ型)
*   `jsonb` (PostgreSQL データ型)

### 依存している環境変数

このマイグレーションファイル自体は直接環境変数を参照しませんが、Supabaseプロジェクト全体で利用される環境変数（例: サービスロールキーなど）は、Supabase CLIやダッシュボード経由で設定されている必要があります。

## 6. セキュリティ・パフォーマンス上の注意点

*   **RLS (Row Level Security)**:
    *   各テーブルにはRLSが有効化されており、`FOR SELECT`, `USING`, `WITH CHECK` 句によって、認証されたユーザーが自身の権限に基づいてデータにアクセスできるかどうかが厳密に制御されています。
    *   `is_team_admin`, `get_user_role_in_team`, `get_my_family_ids`, `get_my_team_ids` といったカスタム関数は、RLSポリシー内でユーザーの権限を判断するために頻繁に使用されています。これらの関数のロジックが正しいことが、セキュリティの観点から非常に重要です。
    *   `claim_member` 関数は `SECURITY DEFINER` で定義されており、関数の所有者（`postgres`）の権限で実行されます。これにより、呼び出し元のユーザー権限に関わらず、ロジックが正しく実行されることが保証されますが、関数内のロジックに脆弱性があるとシステム全体に影響を与える可能性があるため、注意が必要です。
*   **パフォーマンス**:
    *   `get_my_team_ids` のような複数のテーブルを `UNION` する関数や、ネストした `SELECT` を含むRLSポリシーは、大規模なデータセットではパフォーマンスのボトルネックになる可能性があります。必要に応じて、インデックスの追加やクエリの最適化を検討してください。
    *   `set_config('search_path', '', false);` は、スキーマ検索パスを空にすることで、意図しないスキーマからのオブジェクト参照を防ぎますが、デフォルトの `search_path` で管理されるオブジェクト（例: `public` スキーマ内のオブジェクト）へのアクセスには、明示的なスキーマ名（`public.`）の指定が推奨されます。
*   **データ整合性**:
    *   `members` テーブルの `birth_month` には `1` から `12` の範囲チェック制約があります。
    *   `claim_code` には `(team_id, claim_code)` のユニーク制約があり、同じチーム内で同じコードが重複して存在しないことを保証します。
    *   外部キー制約は、データの参照整合性を維持するために重要です。 `ON DELETE CASCADE` や `ON DELETE SET NULL` の設定が、データの削除時にどのように影響するかを理解しておく必要があります。
*   **トリガー**:
    *   `handle_new_team` トリガーは、チーム作成時に `team_admins` テーブルに自動でレコードを作成します。このトリガーが予期せぬ副作用を引き起こさないか、テストで確認することが重要です。
*   **ENUM 型**:
    *   ENUM 型は、指定された値以外を許可しないため、データの一貫性を保つのに役立ちますが、新しい値を追加する際にはマイグレーションが必要になります。
*   **エラーハンドリング**:
    *   `claim_member` 関数では、`RAISE EXCEPTION` を使用して、特定のエラー状況（家族グループが見つからない、コードが重複している、コードまたは誕生月が間違っている）で処理を中断します。これらの例外は、クライアントアプリケーションで適切にキャッチし、ユーザーにフィードバックする必要があります。
    *   `DO $$ ... EXCEPTION WHEN duplicate_object THEN null; END $$;` のブロックは、ENUM型が既に存在する場合にエラーを発生させずに処理を続行するためのものです。これは、マイグレーションの冪等性を保つために有効です。

---