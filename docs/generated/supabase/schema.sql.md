---
source_hash: 1894a7ffa13e9ed6a011576eb006f358
---

# supabase/schema.sql の解説

## 1. 概要
このファイルは、チーム管理アプリケーションのデータベーススキーマを定義します。ユーザー、チーム、イベント、メンバーなどのデータを管理し、それらの間の関係性や、アクセス権限（Row Level Security）を定義しています。

## 2. 設計意図と役割
このスキーマは、Supabaseをバックエンドとして利用するアプリケーションのデータ基盤を構築することを目的としています。PostgreSQLの機能（ENUM型、関数、トリガー、インデックス、外部キー制約、Row Level Security）を駆使し、データの整合性、セキュリティ、およびパフォーマンスを確保します。特に、ユーザー認証（auth.users）、チーム管理、メンバー管理、イベント管理、家族グループ連携などのコア機能のデータ構造とアクセス制御を定義しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    User[認証済みユーザー] -->|認証情報| Auth(Supabase Auth)
    User --|INSERT/UPDATE/DELETE| Profiles[profiles]
    User --|INSERT/UPDATE/DELETE| Families[families]
    User --|INSERT/UPDATE/DELETE| FamilyUsers[family_users]
    User --|INSERT/UPDATE/DELETE| PushSubscriptions[push_subscriptions]
    User --|INSERT/UPDATE/DELETE| ClaimAttempts[claim_attempts]
    Auth.Users -->|ID参照| Profiles
    Auth.Users -->|ID参照| Families(owner_id)
    Auth.Users -->|ID参照| FamilyUsers(user_id)
    Auth.Users -->|ID参照| TeamAdmins(user_id)
    Auth.Users -->|ID参照| SuperAdmins(user_id)

    User --|INSERT| Teams[teams]
    Teams --|Trigger: on_team_created| HandleNewTeam(handle_new_team) --> TeamAdmins
    Teams -->|INSERT/UPDATE/DELETE| Events[events]
    Teams -->|INSERT/UPDATE/DELETE| Announcements[announcements]
    Teams -->|INSERT/UPDATE/DELETE| EventTemplates[event_templates]
    Teams -->|INSERT/UPDATE/DELETE| AnnouncementTemplates[announcement_templates]
    Teams -->|INSERT/UPDATE/DELETE| DescriptionTemplates[description_templates]
    Teams -->|INSERT/UPDATE/DELETE| LocationTemplates[location_templates]
    Teams -->|INSERT/UPDATE/DELETE| Groups[groups]
    Teams -->|INSERT/UPDATE/DELETE| Members[members]
    Teams -->|INSERT/UPDATE/DELETE| MemberInvitations[member_invitations]
    Teams -->|INSERT/UPDATE/DELETE| TeamAdmins(team_id)

    TeamAdmins --|INSERT/UPDATE/DELETE| TeamAdmins
    TeamAdmins -->|ROLE参照| AdminRoleEnum(public.admin_role)

    Members -->|INSERT/UPDATE/DELETE| GroupMembers[group_members]
    Members -->|INSERT/UPDATE/DELETE| Attendances[attendances]
    Members -->|REFERENCE| Families(family_id)

    Groups -->|INSERT/UPDATE/DELETE| GroupMembers(group_id)
    Groups -->|Self-reference| Groups(parent_group_id)

    Events -->|INSERT/UPDATE/DELETE| Attendances(event_id)
    Events -->|INSERT/UPDATE/DELETE| AttendanceTokens[attendance_tokens]

    Announcements -->|INSERT/UPDATE/DELETE| AnnouncementReads[announcement_reads]

    Families -->|INSERT/UPDATE/DELETE| FamilyUsers(family_id)
    Families -->|INSERT/UPDATE/DELETE| FamilyInvitations[family_invitations]

    Functions -->|Called by| Policies
    Functions -->|Called by| Triggers
    Functions -->|Called by| Tables

    subgraph Enums
        AdminRoleEnum
        AttendanceStatusEnum(public.attendance_status)
        MemberStatusEnum(public.member_status)
        TeamCategoryEnum(public.team_category)
    end

    subgraph Functions
        GetMyFamilyIDs[get_my_family_ids]
        GetMyTeamIDs[get_my_team_ids]
        GetUserRoleInTeam[get_user_role_in_team]
        IsTeamAdmin[is_team_admin]
        ClaimMember[claim_member]
        HandleNewTeam
        HandleNewUser[handle_new_user]
    end

    subgraph Triggers
        OnTeamCreated[on_team_created]
    end

    subgraph Row Level Security Policies
        RLS(RLS Policies)
    end

    RLS --|Uses| Functions
    RLS --|Uses| Auth
    RLS --|Uses| Enums
```

## 4. 主要な関数・コンポーネント

### ENUM Types
*   **`public.admin_role`**: チーム管理者のロール（`owner`, `coach`, `manager`, `admin`）を定義します。
*   **`public.attendance_status`**: 出欠のステータス（`present`, `absent`, `late`, `early_leave`, `undecided`）を定義します。
*   **`public.member_status`**: メンバーのステータス（`active`, `archived`）を定義します。
*   **`public.team_category`**: チームのカテゴリ（`school`, `general`）を定義します。

### Functions
*   **`public.claim_member(p_claim_code text, p_birth_month integer) returns boolean`**:
    *   **役割**: ユーザーが提供したコードと誕生月を使用して、家族グループにメンバーを紐付けます。
    *   **入出力**:
        *   入力: `p_claim_code` (メンバーの請求コード), `p_birth_month` (メンバーの誕生月)
        *   出力: `boolean` (成功した場合は `true`)
    *   **補足**: 試行回数制限、家族グループの存在確認、メンバーとの照合、およびメンバー情報の更新（`family_id`の設定、`claim_code`の無効化）を行います。失敗時には`claim_attempts`テーブルに記録されます。

*   **`public.get_my_family_ids() returns TABLE(family_id uuid)`**:
    *   **役割**: 現在認証されているユーザーが所属する家族グループのIDリストを取得します。
    *   **入出力**:
        *   出力: `uuid` (所属する家族グループのID)

*   **`public.get_my_team_ids() returns SETOF uuid`**:
    *   **役割**: 現在認証されているユーザーが関与している（オーナー、管理者、メンバーとして所属する）チームのIDリストを取得します。
    *   **入出力**:
        *   出力: `uuid` (関与しているチームのID)

*   **`public.get_user_role_in_team(_team_id uuid) returns text`**:
    *   **役割**: 特定のチームにおける現在の認証済みユーザーのロール（`owner`, `admin`, `manager`, `coach`, `general`, `none`）を取得します。
    *   **入出力**:
        *   入力: `_team_id` (対象のチームID)
        *   出力: `text` (ユーザーのロール)

*   **`public.handle_new_team() returns trigger`**:
    *   **役割**: 新しいチームが作成された際に、自動的に`team_admins`テーブルにオーナーとしてのエントリを作成するトリガー関数です。
    *   **入出力**:
        *   トリガー: `AFTER INSERT ON public.teams`

*   **`public.handle_new_user() returns trigger`**:
    *   **役割**: 新しいユーザーが作成された際に、`profiles`テーブルに初期エントリを作成するトリガー関数です。ユーザー名やメールアドレスが設定されます。
    *   **入出力**:
        *   トリガー: `AFTER INSERT ON auth.users`

*   **`public.is_team_admin(p_team_id uuid) returns boolean`**:
    *   **役割**: 現在認証されているユーザーが、指定されたチームの管理者（オーナーまたは`team_admins`テーブルに登録されている）であるかを確認します。
    *   **入出力**:
        *   入力: `p_team_id` (対象のチームID)
        *   出力: `boolean` (管理者であれば `true`)

### Tables
*   **`announcement_reads`**: ユーザーがどの告知を読んだかを記録します。
*   **`announcement_templates`**: 告知のテンプレートをチームごとに保存します。
*   **`announcements`**: チームに属する告知情報を格納します。
*   **`attendance_tokens`**: 出欠確認のためのトークンを生成します。
*   **`attendances`**: イベントへのメンバーの出欠状況を記録します。
*   **`claim_attempts`**: メンバー請求コードの試行履歴を記録します（レートリミット用）。
*   **`description_templates`**: イベント説明のテンプレートをチームごとに保存します。
*   **`event_templates`**: イベントのテンプレートをチームごとに保存します。
*   **`events`**: チームで開催されるイベント情報を格納します。
*   **`families`**: 家族グループを管理します。
*   **`family_invitations`**: 家族グループへの招待情報を管理します。
*   **`family_users`**: ユーザーと家族グループの多対多の関係を管理します。
*   **`group_members`**: グループとメンバーの関係を管理します。
*   **`groups`**: チーム内のメンバーグループを階層的に管理します。
*   **`location_templates`**: 場所のテンプレートをチームごとに保存します。
*   **`member_invitations`**: チームへのメンバー招待情報を管理します。
*   **`members`**: チームのメンバー情報を格納します。
*   **`profiles`**: ユーザーの追加プロフィール情報（名前、ロール、同意情報など）を格納します。
*   **`push_subscriptions`**: Web Push通知のための購読情報を格納します。
*   **`super_admins`**: システム全体のスーパーアドミンを定義します。
*   **`team_admins`**: チーム管理者のロールと権限を定義します。
*   **`teams`**: チーム情報を格納します。

### Triggers
*   **`on_team_created`**: `teams`テーブルへのINSERT時に`handle_new_team`関数を実行し、チームオーナーを`team_admins`に自動追加します。

### Row Level Security (RLS) Policies
RLSポリシーは、各テーブルに対するデータアクセス権限を定義します。
*   **`announcements`**: 管理者や関連する家族メンバーのみが閲覧・管理可能。
*   **`events`**: 管理者、メンバー、またはその家族のみが閲覧・管理可能。
*   **`members`**: チーム管理者、またはメンバーの家族のみが閲覧可能。
*   **`teams`**: チームオーナー、管理者、またはメンバーの家族が閲覧可能。
*   **`profiles`**: ユーザー自身、または関連する管理者・家族メンバーのみが閲覧可能。
*   その他、各テーブルで細かくアクセス制御が定義されています。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**: 上記「Tables」セクション参照。
*   **インポートしている主要ライブラリ**: Supabaseが提供するPostgreSQL拡張機能 (`pg_graphql`, `pg_stat_statements`, `pgcrypto`, `supabase_vault`, `uuid-ossp`) を利用しています。
*   **依存している環境変数**: このスキーマファイル自体は直接的な環境変数の参照は行いませんが、SupabaseのAuth機能 (`auth.uid()`, `auth.role()`) を利用しており、これらはSupabaseプロジェクトの設定に依存します。

## 6. セキュリティ・パフォーマンス上の注意点

*   **Row Level Security (RLS)**: ほとんどのテーブルでRLSが有効化されており、認証されたユーザーが自身の権限に基づいてのみデータにアクセスできるように制御されています。開発者は、各RLSポリシーが意図した通りに機能するかを十分にテストする必要があります。
*   **関数とトリガー**: `claim_member`関数や`handle_new_user`トリガーなどは、ビジネスロジックとデータ操作をカプセル化しています。これらのロジックの正確性がアプリケーション全体の挙動に影響します。
*   **インデックス**: 多くのテーブルで、検索パフォーマンス向上のためにインデックスが設定されています（例: `idx_events_team_start`）。クエリパフォーマンスに問題がある場合は、追加のインデックス作成や既存インデックスの見直しを検討してください。
*   **外部キー制約**: テーブル間のデータ整合性を保つために、外部キー制約が設定されています。これにより、関連するデータが削除された場合などの挙動が定義されています（例: `ON DELETE CASCADE`）。
*   **レートリミット**: `claim_member`関数内で、`claim_attempts`テーブルを用いた請求コードの試行回数制限が実装されており、ブルートフォース攻撃などから保護しています。
*   **NULL許容**: `events.scheduled_at`などのフィールドは`NULL`を許容しており、即時公開と予約公開のイベントを区別できるようにしています。RLSポリシーではこれらの`NULL`値を考慮した条件が設定されている場合があります。