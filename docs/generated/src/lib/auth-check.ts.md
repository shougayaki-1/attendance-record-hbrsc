```markdown
---
source_hash: a64190e331d01209d25a1b5da84a21cf
---

# auth-check.ts の解説

## 1. 概要
このファイルは、ユーザーが特定のチームに対する権限を持っているかを確認するための認証チェック機能を提供します。チームのオーナー、管理者、マネージャー、コーチといった役割に基づいたアクセス制御を行います。

## 2. 設計意図と役割
本モジュールは、アプリケーションのセキュリティレイヤーの一部として、クライアントサイドやAPIエンドポイントにおける機密データや機能へのアクセスを制限する役割を担います。Supabase をバックエンドとして利用し、`teams` および `team_admins` テーブルからロール情報を取得することで、柔軟かつ安全な権限管理を実現します。`TypedSupabaseClient` を使用することで、型安全なデータベース操作を保証しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ユーザーリクエスト] --> B{checkRole 関数呼び出し};
    B --> C{Supabase Client};
    C --> D[teams テーブル: owner_id 取得];
    D --> E{ユーザーがオーナーか？};
    E -- Yes --> F[true 返却];
    E -- No --> G[team_admins テーブル: role 取得];
    G --> H{admin 存在するか？};
    H -- No --> I[false 返却];
    H -- Yes --> J{許可されたロールに含まれるか？};
    J -- Yes --> K[true 返却];
    J -- No --> L[false 返却];

    subgraph Exported Functions
        M[requireAdminRole] --> B;
        N[requireManagerRole] --> B;
        O[requireCoachRole] --> B;
    end

    M --> P[allowedRoles: ['admin']];
    N --> Q[allowedRoles: ['admin', 'manager']];
    O --> R[allowedRoles: ['admin', 'manager', 'coach']];
```

## 4. 主要な関数・コンポーネント
- **`checkRole`**:
    - **役割**: 指定された `teamId` のチームにおける `userId` のロールが、`allowedRoles` 配列に含まれるロールのいずれかであるかを確認するプライベートヘルパー関数。
    - **入力**:
        - `supabase`: 認証済みの Supabase クライアントインスタンス (`TypedSupabaseClient`)。
        - `teamId`: 確認対象のチームID (string)。
        - `userId`: 確認対象のユーザーID (string)。
        - `allowedRoles`: 許可されるロールの配列 (`AdminRole[]`)。
    - **出力**: ユーザーが指定されたロールのいずれかを持つ場合は `true`、そうでない場合は `false` を返す (Promise<boolean>)。
    - **ロジック**:
        1. `teams` テーブルから `teamId` に一致するチームの `owner_id` を取得します。
        2. `userId` が `owner_id` と一致する場合、`true` を返します (オーナーは全ての権限を持つ)。
        3. `team_admins` テーブルから `teamId` と `userId` に一致するレコードの `role` を取得します。
        4. レコードが存在しない（ユーザーがチーム管理者ではない）場合、`false` を返します。
        5. 取得したロールが `allowedRoles` 配列に含まれているかを確認し、結果を返します。

- **`requireAdminRole`**:
    - **役割**: ユーザーがチームの管理者 (admin) ロール以上を持つかを確認します。
    - **入力**: `supabase`, `teamId`, `userId`
    - **出力**: `Promise<boolean>` (adminロール以上であればtrue)
    - **内部処理**: `checkRole` を `allowedRoles: [ROLES.ADMIN]` として呼び出します。

- **`requireManagerRole`**:
    - **役割**: ユーザーがチームのマネージャー (manager) ロール以上を持つかを確認します。
    - **入力**: `supabase`, `teamId`, `userId`
    - **出力**: `Promise<boolean>` (admin または manager ロールであればtrue)
    - **内部処理**: `checkRole` を `allowedRoles: [ROLES.ADMIN, ROLES.MANAGER]` として呼び出します。

- **`requireCoachRole`**:
    - **役割**: ユーザーがチームのコーチ (coach) ロール以上を持つかを確認します。
    - **入力**: `supabase`, `teamId`, `userId`
    - **出力**: `Promise<boolean>` (admin, manager, または coach ロールであればtrue)
    - **内部処理**: `checkRole` を `allowedRoles: [ROLES.ADMIN, ROLES.MANAGER, ROLES.COACH]` として呼び出します。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`: チームの基本情報（`id`, `owner_id` など）を格納。
    - `team_admins`: チーム管理者とそのロール情報（`team_id`, `user_id`, `role` など）を格納。
- **インポートしている主要ライブラリ**:
    - `@supabase/supabase-js` (またはそれにラップされた `TypedSupabaseClient`): Supabase とのインタラクションに使用。
- **依存している定数**:
    - `ROLES`: チームのロール定義 (例: `{ ADMIN: 'admin', MANAGER: 'manager', COACH: 'coach' }`)。

## 6. セキュリティ・パフォーマンス上の注意点
- **RLS (Row Level Security)**: Supabase の RLS を適切に設定し、認証されていない、または権限のないユーザーが `teams` や `team_admins` テーブルに直接アクセスできないようにする必要があります。このモジュールのロジックは、クライアント側での認証チェックの補助として使用し、バックエンドでの最終的なアクセス制御は RLS に依存することが推奨されます。
- **パフォーマンス**: データベースクエリは、ID による `eq` フィルタリングと `single()` を使用しているため、インデックスが正しく設定されていれば効率的です。しかし、大量のロールチェックが頻繁に行われる場合は、キャッシュ戦略（例: Redisなど）の導入を検討する価値があります。
- **入力バリデーション**: `teamId` や `userId` は、不正な入力やSQLインジェクションを防ぐために、必要に応じてバリデーションを行うべきです。このモジュールでは、`TypedSupabaseClient` を使用しているため、基本的な型安全性は確保されています。
- **`AdminRole` 型**: `AdminRole` 型で定義されているロール (`'owner' | 'admin' | 'manager' | 'coach'`) は、`team_admins` テーブルの `role` カラムの値と一致する必要があります。型キャスト `admin.role as AdminRole` は、`team_admins` テーブルの `role` カラムがこれらのいずれかの値を持つことを前提としています。テーブル定義と型定義の整合性を保つことが重要です。
```