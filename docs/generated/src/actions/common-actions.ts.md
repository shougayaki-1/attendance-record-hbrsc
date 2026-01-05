```markdown
---
source_hash: f38eaeb90f85a857279c38d7e4a4bfb8
---

# src/actions/common-actions.ts の解説

## 1. 概要
このファイルは、認証済みのユーザーが所属するチームのリソース（イベントテンプレート、場所テンプレート、説明テンプレート、お知らせテンプレート、グループ）をSupabaseから効率的に取得するためのサーバーアクションを提供します。これにより、クライアントサイドは必要なデータを一度にまとめて取得できます。

## 2. 設計意図と役割
本ファイルは、Next.jsのApp Routerにおけるサーバーアクションとして、バックエンド処理を担当します。指定されたチームID群に紐づく複数のリソースを、`Promise.all` を利用した並列処理で高速に取得することを目的としています。これにより、UIの表示速度向上に貢献します。SupabaseのサーバーサイドSDKを利用することで、認証情報に基づいたセキュアなデータアクセスを実現します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[fetchTeamResources 関数呼び出し] --> B{認証済みユーザーか？};
    B -- No --> C[null を返す];
    B -- Yes --> D{チームID配列が空か？};
    D -- Yes --> E[空のリソースオブジェクトを返す];
    D -- No --> F[Supabaseクライアント初期化];
    F --> G[複数のSupabaseクエリを並列実行];
    G --> H[event_templates 取得];
    G --> I[location_templates 取得];
    G --> J[description_templates 取得];
    G --> K[announcement_templates 取得];
    G --> L[groups 取得];
    H --> M[結果を統合];
    I --> M;
    J --> M;
    K --> M;
    L --> M;
    M --> N[統合されたリソースオブジェクトを返す];
```

## 4. 主要な関数・コンポーネント
- **fetchTeamResources(teamIds: string[])**:
    - **役割**: 指定されたチームID群に紐づく、イベントテンプレート、場所テンプレート、説明テンプレート、お知らせテンプレート、およびグループのリストをSupabaseから取得します。
    - **入力**: `teamIds` (string[]) - リソースを取得したいチームのID配列。
    - **出力**:
        - `Promise<{ eventTemplates: any[]; locationTemplates: any[]; descTemplates: any[]; announcementTemplates: any[]; groups: any[]; } | null>`
        - ユーザーが認証されていない場合は `null` を返します。
        - `teamIds` が空の場合は、各リソースの空配列を含むオブジェクトを返します。
        - 認証済みでチームIDが指定されている場合は、取得したリソースのリストを含むオブジェクトを返します。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `event_templates`
    - `location_templates`
    - `description_templates`
    - `announcement_templates`
    - `groups`
- **インポートしている主要ライブラリ**:
    - `createClient` from "@/utils/supabase/server": Supabaseのサーバーサイドクライアントを生成するために使用されます。
- **依存している環境変数**:
    - Supabaseクライアントの初期化に必要な環境変数 (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_ANON_KEY` など) が、`@/utils/supabase/server` 内で参照されていると想定されます。

## 6. セキュリティ・パフォーマンス上の注意点
- **認証**: `supabase.auth.getUser()` を使用して、リクエストが認証済みユーザーからのものであることを確認しています。認証されていない場合は `null` を返すことで、不正なデータアクセスを防いでいます。
- **RLS (Row Level Security)**: SupabaseのRLSが適切に設定されていれば、`in("team_id", teamIds)` によるフィルタリングは、ユーザーがアクセス権限を持つチームのリソースのみを取得することを保証します。
- **パフォーマンス**:
    - `Promise.all` を使用して、複数のSupabaseクエリを並列実行することで、I/O待ち時間を削減し、データ取得のパフォーマンスを向上させています。
    - `select("*")` は、必要最低限のカラムのみを選択するように適宜変更することを推奨します。これにより、転送データ量を削減できます。
    - 取得したデータには `order("created_at", { ascending: false })` や `order("name")` によるソートが適用されています。
- **エラーハンドリング**: 現在、Supabaseクエリのエラーハンドリングは明示的に行われていません。`et.data || []` のように、`null` や `undefined` の場合に空配列を返す処理は行われていますが、Supabaseからのエラーレスポンスを捕捉・処理するロジックを追加することが望ましいです。
```