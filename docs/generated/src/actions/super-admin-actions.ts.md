```markdown
---
source_hash: ff7b60992e2975ed9c5a9f46ae6b099e
---

# super-admin-actions.ts の解説

## 1. 概要
このファイルは、特権管理者（Super Admin）のみが実行できる、アプリケーション全体のチーム管理機能を提供します。
全チーム情報の取得や、個々のチーム設定（請求プラン、GAS連携有効化など）の更新を可能にします。
Next.js の Server Actions を利用して、クライアントサイドからの直接的なAPI呼び出しを防ぎ、セキュリティとパフォーマンスを向上させています。

## 2. 設計意図と役割
このモジュールは、アプリケーションのグローバルな管理者権限を持つユーザーが、システム全体の状態を把握し、必要に応じて構成を変更できるようにするために存在します。

- **特権管理**: `isSuperAdmin` 関数により、実行権限を厳格にチェックし、不正なアクセスを防ぎます。
- **データ集約**: `getAllTeamsForAdmin` では、複数のSupabaseテーブル（`teams`, `members`, `profiles`）から関連データを効率的に取得し、管理者が見やすい形式に整形します。Supabase の RLS (Row Level Security) を回避するために、サービスロールキーを持つ `createAdminClient` を使用しています。
- **状態管理**: `updateTeamStatus` は、チームの重要な設定値を更新し、変更を即座にアプリケーション全体に反映させるために `revalidatePath` を活用しています。
- **技術スタック**:
    - **Next.js Server Actions**: サーバーサイドでのみ実行されるため、APIキーなどの機密情報をクライアントに露出させることなく、直接データベース操作を実行できます。また、クライアントサイドのバンドルサイズを削減します。
    - **Supabase**: バックエンドデータベースとして利用。認証、データストレージ、およびリアルタイム機能を提供します。`@supabase/supabase-js` のクライアントライブラリを使用しています。
    - **TypeScript**: 型安全性を確保し、開発時のエラーを早期に検出します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    subgraph "Server Actions"
        A[isSuperAdmin] --> B{Supabase Auth Check};
        A --> C{Super Admins Table Check};
        D[getAllTeamsForAdmin] --> A;
        D --> E{createAdminClient};
        E --> F[Supabase Admin Client];
        F --> G[Fetch Teams with Member Count];
        G --> H[Extract Owner IDs];
        F --> I[Fetch Profiles for Owners];
        H --> I;
        I --> J[Map Profiles to Owner Names];
        G --> K[Combine Team and Profile Data];
        K --> L[Return Team Summaries];
        M[updateTeamStatus] --> A;
        M --> E;
        E --> N[Supabase Admin Client];
        N --> O[Update Team Record];
        O --> P[revalidatePath("/super-admin")];
        P --> Q[Return Success Status];
    end

    subgraph "Supabase Operations"
        B -- Authenticated User --> C;
        C -- Is Super Admin --> D;
        C -- Is Super Admin --> M;
        F -- Query --> db_teams[teams table];
        F -- Query --> db_members[members relation];
        F -- Query --> db_profiles[profiles table];
        N -- Update --> db_teams;
    end

    B -- Not Authenticated --> D;
    C -- Not Super Admin --> D;
    C -- Not Super Admin --> M;
```

## 4. 主要な関数・コンポーネント

- **`createAdminClient()`**:
    - **役割**: SupabaseのService Role Keyを使用して、認証・認可（RLS）をバイパスしたクライアントインスタンスを生成します。これにより、管理者権限を持つ操作を安全に実行できます。
    - **入出力**:
        - **入力**: なし
        - **出力**: Supabaseクライアントインスタンス (`SupabaseClient<Database>`)

- **`isSuperAdmin()`**:
    - **役割**: 現在認証されているユーザーが、`super_admins` テーブルに存在するかどうかを確認し、特権管理者権限を持つかを判定します。
    - **入出力**:
        - **入力**: なし (認証情報は `createServerClient` から取得)
        - **出力**: `Promise<boolean>` (特権管理者であれば `true`、そうでなければ `false`)

- **`getAllTeamsForAdmin()`**:
    - **役割**: システム内の全てのチーム情報を取得し、管理者が確認しやすい形式（`TeamSummary` 型）で返します。チームの基本情報に加え、オーナー名、メンバー数、請求プラン、GAS連携の状態などを集約します。
    - **入出力**:
        - **入力**: なし (実行前に `isSuperAdmin` で権限チェック)
        - **出力**: `Promise<TeamSummary[]>` (全チームのサマリー情報の配列)
        - **例外**: 権限がない場合 `Error("Forbidden")` をスロー

- **`updateTeamStatus(teamId: string, updates: { billing_plan?: string; is_gas_enabled?: boolean })`**:
    - **役割**: 指定されたチームIDのレコードに対し、請求プランやGAS連携の有効化状態などの設定を更新します。
    - **入出力**:
        - **入力**:
            - `teamId`: 更新対象のチームID (`string`)
            - `updates`: 更新するフィールドと値のオブジェクト (`{ billing_plan?: string; is_gas_enabled?: boolean }`)
        - **出力**: `Promise<{ success: true }>`
        - **例外**: 権限がない場合 `Error("Forbidden")` をスロー

- **`TeamSummary` (Type)**:
    - **役割**: `getAllTeamsForAdmin` 関数が返す、各チームの概要情報を表現するTypeScriptの型定義です。

## 5. データモデル・依存関係

- **利用しているSupabaseテーブル**:
    - `teams`: チームの基本情報、請求プラン、GAS連携状態などを格納。
    - `super_admins`: 特権管理者ユーザーのIDを格納。
    - `profiles`: ユーザーのプロフィール情報（特に`name`）を格納。
    - `members`: チームとユーザーの関連、およびメンバー数をカウントするために利用。

- **インポートしている主要ライブラリ**:
    - `@supabase/supabase-js`: Supabaseとのインタラクションに使用。
    - `next/cache`: `revalidatePath` を使用し、キャッシュを無効化するためにインポート。
    - `@/utils/supabase/server`: サーバーサイドでSupabaseクライアントを生成するユーティリティ。
    - `@/types/supabase`: Supabaseの型定義。

- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    - `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー。RLSをバイパスするために使用されます。

## 6. セキュリティ・パフォーマンス上の注意点

- **RLS (Row Level Security) の回避**:
    - `createAdminClient` 関数は、`SUPABASE_SERVICE_ROLE_KEY` を使用して、SupabaseのRLSポリシーを回避します。これは、特権管理者権限でシステム全体にアクセスするために必要ですが、**このキーは絶対にクライアントサイドに露出させてはなりません**。Server Actions内で安全に利用されています。

- **認証と認可**:
    - 全てのServer Actionは、まず `isSuperAdmin()` 関数を呼び出して、実行者が特権管理者であるかを確認します。これにより、許可されたユーザーのみがこれらの操作を実行できます。

- **データ取得の効率化**:
    - `getAllTeamsForAdmin` では、リレーションエラーを避けるため、チーム情報とオーナーのプロフィール情報を別々に取得し、後から結合する方式を採用しています。これは、複雑なJOIN操作を避けるための代替策です。`ownerIds` を `Set` でユニークにし、`profiles` テーブルへのクエリを最適化しています。

- **キャッシュ管理**:
    - `updateTeamStatus` 関数では、変更が即座に反映されるように `revalidatePath("/super-admin")` を使用しています。これにより、`/super-admin` パスに関連するキャッシュデータがクリアされ、最新の情報が取得されるようになります。

- **型安全性**:
    - `updateTeamStatus` 関数内での `updates as any` の使用は、`types/supabase.ts` の `teams` テーブルの `update` 型定義で `name` が必須になっている場合に、`name` を指定せずに更新しようとすると型エラーが発生するのを回避するための暫定的な処置です。可能であれば、型定義の見直しや、より安全な更新方法を検討することが望ましいです。
```