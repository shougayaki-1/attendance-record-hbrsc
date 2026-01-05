source_hash: e71a184b716287d1f9db031416fe9fa4
---

# src/actions/template-actions.ts の解説

## 1. 概要
このファイルは、イベント、場所、詳細、お知らせといった様々なテンプレートの作成、更新、削除を行うサーバーアクションを定義します。
ユーザー認証と権限チェックを行い、安全なデータ操作を実現します。
フォームからのデータを受け取り、Supabaseデータベースと連携します。

## 2. 設計意図と役割
このファイルは、Next.jsのサーバーアクションとして、バックエンドAPIエンドポイントの役割を担います。
ユーザーがテンプレートを管理するためのCRUD操作を提供し、アプリケーションのデータ永続化層（Supabase）とのインタフェースとして機能します。
`createClient`によるSupabaseクライアントの初期化、`revalidatePath`によるキャッシュの無効化、`templateSchema`による入力値のバリデーション、`requireManagerRole`による権限チェックなど、堅牢なアプリケーション開発に必要な要素を組み込んでいます。
これにより、フロントエンドからの直接的なデータ操作を防ぎ、セキュリティと一貫性を確保しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[クライアントからのリクエスト] --> B{サーバーアクション実行};
    B --> C{validateTemplateRequest};
    C -- 認証/バリデーション --> D{認証・権限チェック OK?};
    D -- No --> E[エラーレスポンス];
    D -- Yes --> F[テンプレート操作];
    F -- upsertEventTemplate --> G[event_templates DB操作];
    F -- upsertLocationTemplate --> H[location_templates DB操作];
    F -- upsertDescriptionTemplate --> I[description_templates DB操作];
    F -- upsertAnnouncementTemplate --> J[announcement_templates DB操作];
    F -- delete...Template --> K[対応するDBテーブル削除];
    G --> L[revalidatePath];
    H --> L;
    I --> L;
    J --> L;
    K --> L;
    L --> M[成功レスポンス];
    E --> Z[クライアントへレスポンス];
    M --> Z;

    subgraph 認証・バリデーション
        C
        D
    end
    subgraph DB操作
        G
        H
        I
        J
        K
    end
```

## 4. 主要な関数・コンポーネント

-   **`validateTemplateRequest(formData: FormData)`**:
    -   役割: `FormData`から必要なデータを抽出し、Supabaseクライアントを生成し、ユーザー認証と`templateSchema`による入力値のバリデーションを行います。マネージャー権限のチェックもここで行われます。
    -   入力: `FormData` オブジェクト。`teamId`, `name`, `title`, `content`, `description`, `url`, `startTime`, `endTime`, `location`, `targetWeekday` などのフィールドを含む。
    -   出力: `{ error?: string; fieldErrors?: Record<string, string[]>; user: User | null; data: ParsedTemplateData | null; supabase: SupabaseClient | null; }`
        -   `error`: エラーメッセージ（存在する場合）
        -   `fieldErrors`: フィールドごとのバリデーションエラー（存在する場合）
        -   `user`: 認証されたユーザー情報（存在する場合）
        -   `data`: バリデーション済みのデータ（存在する場合）
        -   `supabase`: Supabaseクライアントインスタンス（存在する場合）

-   **`upsertEventTemplate(formData: FormData)`**:
    -   役割: イベントテンプレートの作成または更新を行います。`validateTemplateRequest`で検証後、`event_templates`テーブルにデータを挿入または更新します。
    -   入力: `FormData`オブジェクト (id, teamId, name, title, startTime, endTime, location, description, targetWeekday を含む)
    -   出力: `Promise<ActionResponse>` (success/error, fieldErrors)

-   **`upsertLocationTemplate(formData: FormData)`**:
    -   役割: 場所テンプレートの作成または更新を行います。`validateTemplateRequest`で検証後、`location_templates`テーブルにデータを挿入または更新します。
    -   入力: `FormData`オブジェクト (id, teamId, name, url を含む)
    -   出力: `Promise<ActionResponse>` (success/error, fieldErrors)

-   **`upsertDescriptionTemplate(formData: FormData)`**:
    -   役割: 詳細テンプレートの作成または更新を行います。`validateTemplateRequest`で検証後、`description_templates`テーブルにデータを挿入または更新します。
    -   入力: `FormData`オブジェクト (id, teamId, title, content を含む)
    -   出力: `Promise<ActionResponse>` (success/error, fieldErrors)

-   **`upsertAnnouncementTemplate(formData: FormData)`**:
    -   役割: お知らせテンプレートの作成または更新を行います。`validateTemplateRequest`で検証後、`announcement_templates`テーブルにデータを挿入または更新します。
    -   入力: `FormData`オブジェクト (id, teamId, title, content を含む)
    -   出力: `Promise<ActionResponse>` (success/error, fieldErrors)

-   **`deleteEventTemplate(id: string)`**:
    -   役割: 指定されたIDのイベントテンプレートを削除します。ユーザー認証、権限チェック、テンプレートの存在確認後、`event_templates`テーブルから削除します。
    -   入力: `string` (削除するテンプレートのID)
    -   出力: `Promise<{ success?: boolean; error?: string; }>`

-   **`deleteLocationTemplate(id: string)`**:
    -   役割: 指定されたIDの場所テンプレートを削除します。ユーザー認証、権限チェック、テンプレートの存在確認後、`location_templates`テーブルから削除します。
    -   入力: `string` (削除するテンプレートのID)
    -   出力: `Promise<{ success?: boolean; error?: string; }>`

-   **`deleteDescriptionTemplate(id: string)`**:
    -   役割: 指定されたIDの詳細テンプレートを削除します。ユーザー認証、権限チェック、テンプレートの存在確認後、`description_templates`テーブルから削除します。
    -   入力: `string` (削除するテンプレートのID)
    -   出力: `Promise<{ success?: boolean; error?: string; }>`

-   **`deleteAnnouncementTemplate(id: string)`**:
    -   `役割`: 指定されたIDのお知らせテンプレートを削除します。ユーザー認証、権限チェック、テンプレートの存在確認後、`announcement_templates`テーブルから削除します。
    -   入力: `string` (削除するテンプレートのID)
    -   出力: `Promise<{ success?: boolean; error?: string; }>`

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    -   `event_templates`
    -   `location_templates`
    -   `description_templates`
    -   `announcement_templates`
    -   `auth.users` (ユーザー認証のため、間接的に利用)

-   **インポートしている主要ライブラリ**:
    -   `next/cache` (`revalidatePath`): Next.jsのキャッシュ機構を操作するために使用。
    -   `@supabase/supabase-js`: Supabaseとのインタラクションに使用。
    -   `zod`: 入力データのスキーマ定義とバリデーションに使用。
    -   `@/utils/supabase/server`: Supabaseクライアントをサーバーサイドで初期化するために使用。
    -   `@/lib/schemas`: カスタムスキーマ（`templateSchema`）を定義。
    -   `@/lib/auth-check`: 認証・認可ロジック（`requireManagerRole`）を共通化。

-   **依存している環境変数**:
    -   SupabaseのURLとAnon Key（`createClient`内部で参照される）

## 6. セキュリティ・パフォーマンス上の注意点

-   **認証と認可**:
    -   全てのサーバーアクションは、まず`createClient`でSupabaseクライアントを生成し、`auth.getUser()`でユーザー認証を行います。認証されていない場合はエラーを返します。
    -   `requireManagerRole`関数により、テンプレート操作（CRUD）はチームのマネージャー権限を持つユーザーのみに制限されています。これは、不正なデータ変更を防ぐための重要なセキュリティ対策です。

-   **入力値のバリデーション**:
    -   `templateSchema`を用いた厳格なバリデーションが`validateTemplateRequest`関数内で行われます。これにより、予期しないデータ型や形式のデータがデータベースに保存されるのを防ぎ、アプリケーションの安定性を保ちます。
    -   `targetWeekday`フィールドは、`"-1"` が来た場合に`null`として扱う特殊な処理が行われています。

-   **キャッシュ戦略**:
    -   テンプレートの作成、更新、削除操作が完了するたびに`revalidatePath(`/teams/${data.teamId}/settings`)`が呼び出されます。これは、関連するページ（チーム設定画面など）のキャッシュを無効化し、最新のデータを表示させるための重要な処理です。これにより、UIとデータの一貫性が保たれます。

-   **データ操作の安全性**:
    -   `upsert`操作では、`id`が存在する場合は`update`、存在しない場合は`insert`を条件分岐で行っています。
    -   削除操作では、対象のテンプレートが存在するか、および操作権限があるかを事前にチェックしてから削除を実行します。

-   **エラーハンドリング**:
    -   SupabaseからのDBエラーやバリデーションエラーは、`ActionResponse`オブジェクトの`error`フィールドや`fieldErrors`フィールドを通じてクライアントに返されます。開発者はこれらを適切にハンドリングし、ユーザーにフィードバックする必要があります。

-   **パフォーマンス**:
    -   サーバーアクションはサーバーサイドで実行されるため、クライアントサイドのJSバンドルサイズを直接増加させることはありません。
    -   Supabaseクライアントの初期化やDBクエリは、必要最低限のネットワークリクエストに抑えられるように設計されています。
    -   `revalidatePath`は、データ変更後にUIの更新を保証するために重要ですが、頻繁すぎるパスの再検証はパフォーマンスに影響を与える可能性があります。対象パスの特定は適切に行う必要があります。