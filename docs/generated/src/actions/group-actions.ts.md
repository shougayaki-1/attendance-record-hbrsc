```markdown
---
source_hash: 5848cd54da995e56413496f92bc5acdc
---

# group-actions.ts の解説

## 1. 概要
このファイルは、SupabaseをバックエンドとしたWebアプリケーションにおけるグループ管理機能のサーバーサイドロジックを担います。
グループの作成・更新・削除、およびCSVインポートによるメンバーの一括グループ割り当て機能を提供します。
Next.jsのServer Actionsとして実装されており、クライアントサイドのフォームデータを受け取り、データベース操作を行います。

## 2. 設計意図と役割
このファイルは、ユーザーインターフェースからのグループ関連操作を安全かつ効率的にサーバーサイドで処理することを目的としています。Next.jsのServer Actionsを採用することで、APIルートを別途作成することなく、バックエンドロジックを直接定義できます。これにより、コードの可読性と保守性が向上します。Supabaseクライアントを生成し、認証されたユーザーのみが操作を実行できるようにしています。また、`revalidatePath` を使用して、データ更新後にキャッシュを無効化し、最新のデータを表示させるように設計されています。`createAdminClient` ヘルパー関数は、サービスロールキーを使用して、ユーザー認証をバイパスした強力な操作（将来的な拡張を想定）を可能にします。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Client Request (Server Action)] --> B{createClient()};
    B --> C[supabase.auth.getUser()];
    C --> D{User Authentication};
    D -- Authenticated --> E{Action Logic};
    D -- Unauthenticated --> F[Return { error: "Unauthorized" }];
    E -- upsertGroup --> G[FormData Processing];
    G --> H[supabase.from("groups").update/insert];
    H --> I[revalidatePath];
    I --> J[Return ActionResponse];
    E -- deleteGroup --> K[ID & TeamID Validation];
    K --> L[supabase.from("groups").delete];
    L --> M[revalidatePath];
    M --> N[Return ActionResponse];
    E -- bulkAssignGroups --> O[CSV Data Validation];
    O --> P[Fetch Members & Groups from Supabase];
    P --> Q[Create Member & Group Maps];
    Q --> R[Process CSV Rows];
    R -- Member/Group Not Found --> S[Add Error to errors array];
    R -- Valid Assignment --> T[Add to assignments array];
    T --> U{Assignments exist?};
    U -- Yes --> V[supabase.from("group_members").upsert];
    V --> W[revalidatePath];
    W --> X[Return ActionResponse];
    U -- No --> Y[Return { error: "No data to assign" }];
    S --> X;
```

## 4. 主要な関数・コンポーネント

-   **`createAdminClient()`**:
    *   役割: Supabaseのサービスロールキーを使用した管理者権限を持つクライアントを生成します。これにより、ユーザー認証をバイパスした操作が可能になります（例: バッチ処理、バックグラウンドタスク）。
    *   入出力:
        *   入力: なし
        *   出力: `SupabaseClient<Database>` (管理者権限を持つ)

-   **`CsvGroupAssignmentData` (Type)**:
    *   役割: CSVファイルから読み込まれるメンバーとグループ割り当てデータの型定義です。
    *   フィールド:
        *   `memberName`: メンバーの名前 (string)
        *   `birthday`: メンバーの生年月日 (string, "YYYY-MM-DD"形式を想定)
        *   `groupName`: 割り当てるグループの名前 (string)

-   **`ActionResponse` (Type)**:
    *   役割: サーバーアクションの実行結果を示す汎用的なレスポンス型です。
    *   フィールド:
        *   `success?`: 操作が成功したかどうかのフラグ (boolean)
        *   `error?`: エラーメッセージ (string)
        *   `count?`: 影響を受けたレコード数など (number)
        *   `errors?`: 複数のエラーメッセージのリスト (string[])

-   **`upsertGroup(formData: FormData)`**:
    *   役割: フォームデータを受け取り、指定されたグループを作成または更新します。
    *   入出力:
        *   入力: `FormData` ( `id`, `teamId`, `name`, `parentId`, `targetGradOffsets` を含む)
        *   出力: `Promise<ActionResponse>` (成功またはエラー情報)

-   **`deleteGroup(id: string, teamId: string)`**:
    *   役割: 指定されたIDのグループを削除します。
    *   入出力:
        *   入力: `id` (削除するグループのID), `teamId` (所属チームのID)
        *   出力: `Promise<ActionResponse>` (成功またはエラー情報)

-   **`normalizeDate(dateStr: string | null)`**:
    *   役割: 与えられた日付文字列を "YYYY-MM-DD" 形式に正規化します。無効な日付の場合は空文字列を返します。
    *   入出力:
        *   入力: `dateStr` (日付文字列またはnull)
        *   出力: 正規化された日付文字列または空文字列

-   **`bulkAssignGroups(teamId: string, rows: CsvGroupAssignmentData[])`**:
    *   役割: CSVデータ（`CsvGroupAssignmentData` の配列）に基づいて、メンバーをグループに一括で割り当てます。
    *   入出力:
        *   入力: `teamId` (所属チームのID), `rows` (`CsvGroupAssignmentData` の配列)
        *   出力: `Promise<ActionResponse>` (成功、エラー情報、および処理された件数)

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    *   `groups`: グループ情報を格納。`id`, `team_id`, `name`, `parent_group_id`, `target_grad_offsets` カラムを利用。
    *   `members`: メンバー情報を格納。`id`, `team_id`, `name`, `birthday` カラムを利用。
    *   `group_members`: メンバーとグループの多対多関係を管理。`group_id`, `member_id` カラムを利用。

-   **インポートしている主要ライブラリ**:
    *   `@supabase/supabase-js`: SupabaseのJavaScriptクライアントライブラリ。
    *   `next/cache`: `revalidatePath` 関数を提供し、キャッシュの無効化に使用。
    *   `date-fns`: 日付フォーマット (`format`) のために使用。

-   **依存している環境変数**:
    *   `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    *   `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（`createAdminClient` 用）。

## 6. セキュリティ・パフォーマンス上の注意点

*   **認証**: 全てのServer Actionsは、`createClient()` を通じて認証されたユーザーのみが実行できるように設計されています。未認証の場合は "Unauthorized" エラーが返されます。
*   **データバリデーション**: `upsertGroup` では、FormDataから取得した値の型変換と `parentId` の `none` チェックを行っています。`bulkAssignGroups` では、メンバーとグループの存在チェック、および重複グループ名のチェックを事前に行い、不正なデータでの操作を防いでいます。
*   **パフォーマンス**: `bulkAssignGroups` では、メンバーとグループの情報を一度に取得し、メモリ上のマップに格納することで、ループ内でのデータベースクエリを削減しています。`upsert` 操作は、Supabaseの機能を利用して効率的に複数レコードを処理します。
*   **キャッシュ戦略**: `revalidatePath` を使用して、グループの追加、更新、削除、およびメンバーのグループ割り当て後に、関連するパスのキャッシュを無効化しています。これにより、ユーザーは常に最新のデータを表示できます。
*   **サービスロールキーの管理**: `SUPABASE_SERVICE_ROLE_KEY` は機密情報であり、`.env.local` などの環境変数ファイルで安全に管理し、クライアントサイドに漏洩しないように注意が必要です。`createAdminClient` はサーバーサイドのみで使用されます。
*   **データ整合性**: `bulkAssignGroups` では、メンバーの特定に名前と生年月日の両方を使用することで、意図しないメンバーの誤割り当てを防いでいます。生年月日が一致しない場合は、エラーメッセージでその旨を通知することで、ユーザーが問題を特定しやすくしています。
```