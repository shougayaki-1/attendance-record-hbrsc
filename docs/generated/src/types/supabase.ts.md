---
source_hash: bbec1aedcf5c47390f52f0a3a076fccf
---

# src/types/supabase.ts の解説

## 1. 概要
このファイルは、Supabase（PostgreSQL）のデータベーススキーマから自動生成された TypeScript の型定義ファイルです。アプリケーション全体でデータベースの構造（テーブル、カラム、リレーション、列挙型）を型安全に扱うための「中心的な仕様書」の役割を果たします。

## 2. 設計意図と役割
- **型安全性の担保**: `supabase-js` クライアントと組み合わせて使用することで、クエリの結果や挿入データに対してコンパイル時の型チェックを提供します。
- **スキーマの同期**: データベースの変更をコードに反映させる際の唯一のソース（Source of Truth）となります。
- **ドメインロジックの基盤**: チーム、メンバー、イベント、出席管理といった本システムの主要なドメインモデルが定義されています。

## 3. ロジックフロー / 構造図 (Mermaid)
主要なエンティティの関係性を可視化します。このシステムは「チーム」を核として、メンバー管理とイベント運営が紐付く構造になっています。

```mermaid
erDiagram
    teams ||--o{ members : "belongs to"
    teams ||--o{ events : "organizes"
    teams ||--o{ team_admins : "managed by"
    profiles ||--o{ team_admins : "assigned as"
    
    members ||--o{ attendances : "records"
    events ||--o{ attendances : "tracks"
    
    families ||--o{ members : "groups"
    families ||--o{ family_users : "linked to"
    profiles ||--o{ family_users : "member of"

    teams ||--o{ announcements : "posts"
    announcements ||--o{ announcement_reads : "read by"
    
    teams ||--o{ event_templates : "uses"
    teams ||--o{ location_templates : "uses"
```

## 4. 主要なデータ構造
テーブル群を機能ドメインごとに分類して解説します。

### A. 組織・ユーザー管理
- **`teams`**: 団体の基本設定（カテゴリ、年度開始月、グレード設定など）を保持します。
- **`profiles`**: アプリ利用者の基本プロフィール。
- **`team_admins`**: ユーザーとチームを紐付け、役割（owner, coach, manager, admin）を管理します。

### B. メンバー・家族管理
- **`members`**: 選手や生徒などの実体データ。チームに所属します。
- **`families` / `family_users`**: 保護者とメンバーを紐付けるためのグループ構造。
- **`member_invitations`**: 招待コードやトークンによる新規メンバー登録の管理。

### C. イベント・出席管理
- **`events`**: 練習や試合などの予定。対象学年（target_grad_years）などでフィルタリング可能です。
- **`attendances`**: イベントに対するメンバーの出欠（出席、欠席、遅刻、早退、未定）。
- **`attendance_tokens`**: 簡易的な出欠回答用の認証トークン。

### D. テンプレート・設定
- **`event_templates` / `location_templates` / `description_templates`**: 繰り返し利用するイベント情報や場所の雛形。
- **`announcement_templates`**: お知らせ投稿用の雛形。

## 5. データモデル・依存関係

### 利用している主な列挙型 (Enums)
- **`admin_role`**: `owner`, `coach`, `manager`, `admin`
- **`attendance_status`**: `present`, `absent`, `late`, `early_leave`, `undecided`
- **`member_status`**: `active`, `archived`
- **`team_category`**: `school`, `general`

### データベース関数 (RPC)
- **`claim_member`**: 招待コードと誕生月を用いて、ユーザーがメンバー情報を自身の管理下に紐付けるための関数。

### 依存関係
- **Supabase**: `supabase-js` を介してこの `Database` 型をインポートし、`createClient<Database>(...)` として利用します。

## 6. セキュリティ・パフォーマンス上の注意点

1.  **Row Level Security (RLS)**:
    - 各テーブルにはリレーションに基づく参照制約が設定されています。クエリ発行時は `team_id` や `user_id` によるフィルタリングが適切に行われるよう、RLSポリシーと整合性を取る必要があります。
2.  **JSON 型の扱い**:
    - `teams.grade_config` は `Json` 型です。柔軟な設定が可能ですが、アプリケーション側で使用する際は別途 zod などでのバリデーションが推奨されます。
3.  **関連削除 (Cascade)**:
    - `Relationships` セクションに定義されている外部キー制約に注意してください。例えば `events` が削除された際の `attendances` の挙動などは、DB側の定義に依存します。
4.  **オプショナル項目**:
    - `Insert` や `Update` 型において、多くの項目が `?` (optional) または `null` 許容となっています。ビジネスロジック上必須とする項目は、フロントエンド/バックエンドのバリデーション層で担保する必要があります。