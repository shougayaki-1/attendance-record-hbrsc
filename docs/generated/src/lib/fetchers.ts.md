```markdown
---
source_hash: c5035afa53b383762198ff5a43434d97
---

# src/lib/fetchers.ts の解説

## 1. 概要
このファイルは、アプリケーションのユーザーコンテキストとレイアウト表示に必要なデータを取得するための関数群を提供します。認証されたユーザーが所属するチーム情報や、チームごとの権限、未読のお知らせ数などを効率的に取得し、アプリケーション全体で利用できる形にまとめます。

## 2. 設計意図と役割
このコードは、Next.jsアプリケーションにおけるデータ取得処理を効率化し、共通化することを目的としています。`react`の`cache`および`next/cache`の`unstable_cache`を活用することで、サーバーサイドでのデータ取得頻度を減らし、パフォーマンスを向上させています。Supabaseをバックエンドとして利用し、認証情報、ユーザーの所属チーム、各チームにおけるロール、家族情報などを取得・集約します。これにより、クライアント側ではこれらのデータを再取得することなく、迅速にUIを表示できるようになります。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Client Request] --> B{getUserContext};
    B -- Authenticated --> C[Fetch User Related Data from Supabase];
    B -- Not Authenticated --> D[Return null];
    C --> E{create Client};
    E --> F[Get User];
    F -- User Exists --> G[Fetch Team Admins, Family Users, Owned Teams, Profiles];
    G --> H[Process Family Data];
    H --> I[Build Role Map];
    I --> J[Determine Manageable Team IDs];
    J --> K[Return UserContext];

    K -- Successful --> L{getLayoutData};
    L --> M[Call getUserContext];
    M -- UserContext Available --> N[Create Supabase Client (Service Role)];
    N --> O[Call fetchLayoutDataInternal];
    O -- Fetch Teams & Recent Announcements --> P[Optimized Fetching];
    P --> Q[Fetch Announcement Reads];
    Q --> R[Calculate Unread Count];
    O --> S[Assemble GlobalData & Permissions];
    S --> T[Return Layout Data];

    style B fill:#f9f,stroke:#333,stroke-width:2px
    style L fill:#f9f,stroke:#333,stroke-width:2px
    style O fill:#ccf,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント
- **`getUserContext()`**:
    - **役割**: 現在認証されているユーザーのコンテキスト情報（ユーザーオブジェクト、所属チームIDリスト、チームごとのロールマップ、管理可能なチームIDセット、家族情報、プロフィール情報）を取得します。`react`の`cache`デコレーターにより、同一リクエスト内での複数回の呼び出しがキャッシュされます。
    - **入出力**:
        - **入力**: なし
        - **出力**: `Promise<UserContext | null>` - ユーザーコンテキストオブジェクト、または認証されていない場合は`null`。
- **`fetchLayoutDataInternal(userId, allTeamIds, manageableTeamIds)`**:
    - **役割**: `getUserContext`で取得した情報をもとに、レイアウト表示に必要なチーム情報や直近30日以内のお知らせIDを取得します。Supabaseのサービスロールキーを使用するため、サーバーサイドでのみ実行されます。
    - **入出力**:
        - **入力**:
            - `userId`: string - ユーザーID
            - `allTeamIds`: string[] - ユーザーが所属する全チームID
            - `manageableTeamIds`: string[] - ユーザーが管理可能なチームID
        - **出力**: `Promise<{ teams: any[], announcements: any[], eventTemplates: any[], locationTemplates: any[], descTemplates: any[], announcementTemplates: any[], groups: any[] }>` - レイアウト表示に必要なデータ。テンプレート関連やグループはクライアント側で必要になった際に取得するため、ここでは空配列となります。
- **`getLayoutData()`**:
    - **役割**: アプリケーションのレイアウト表示に必要な総合的なデータを取得します。`getUserContext`を呼び出してユーザーコンテキストを取得し、その情報を用いて`fetchLayoutDataInternal`を`unstable_cache`でラップして呼び出します。未読のお知らせ数を計算し、最終的な`GlobalData`と`UserPermissions`を構築して返します。
    - **入出力**:
        - **入力**: なし
        - **出力**: `Promise<{ user: any, unreadCount: number, globalData: GlobalData, permissions: UserPermissions } | null>` - レイアウト表示に必要な総合データ、またはユーザーが認証されていない場合は`null`。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `team_admins`: チーム管理者とそのロール
    - `family_users`: ユーザーと家族の紐付け
    - `teams`: チーム情報（ID、名前、ロゴ、カテゴリなど）
    - `profiles`: ユーザープロフィール情報
    - `members`: 家族メンバー情報（チームID、名前など）
    - `announcements`: お知らせ情報
    - `announcement_reads`: ユーザーごとのお知らせ既読情報
- **インポートしている主要ライブラリ**:
    - `react`: `cache` デコレーター
    - `next/cache`: `unstable_cache`
    - `@supabase/supabase-js`: Supabaseクライアント
    - `zustand` (推測されるが、コードからは直接importされていない): グローバルステート管理に使用されている可能性
- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL
    - `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー (サーバーサイドでのみ使用)

## 6. セキュリティ・パフォーマンス上の注意点
- **キャッシュ戦略**:
    - `getUserContext` は `cache` を使用しており、同一リクエスト内では一度だけ実行されます。
    - `getLayoutData` 内の `fetchLayoutDataInternal` は `unstable_cache` を使用し、`revalidate: 60` (60秒) のキャッシュ有効期限と、`tags: [\`layout-${user.id}\`]` によるタグベースの無効化を設定しています。これにより、頻繁なデータ取得を防ぎつつ、必要に応じてキャッシュを更新できます。
- **認証・認可**:
    - `getUserContext` はまず認証されたユーザーを取得し、存在しない場合は早期リターンします。
    - SupabaseのRLS (Row Level Security) を利用していることが想定されますが、このファイル自体には明示的なRLS設定は含まれていません。
    - `getLayoutData` では `roleMap` や `manageableTeamIds` を構築し、`permissions` オブジェクトで `isFamily`, `isManager`, `isAdmin` のフラグを提供しています。これらのフラグは、UIでの表示・非表示や機能制限に利用されるべきです。
- **サービスロールキー**: `fetchLayoutDataInternal` では `SUPABASE_SERVICE_ROLE_KEY` を使用しています。これは強力な権限を持つため、サーバーサイドでのみ安全に使用し、クライアントサイドに漏洩しないよう厳重に管理する必要があります。
- **データ取得の最適化**:
    - `fetchLayoutDataInternal` では、`allTeamIds.length > 0` の場合のみSupabaseクエリを実行するようにしています。これにより、ユーザーがどのチームにも所属していない場合などに不要なデータベースアクセスを防ぎます。
    - `announcements` の取得は、過去30日間に限定されており、データ量を削減しています。
    - テンプレート関連やグループ情報は、レイアウト表示に必須ではないため、`fetchLayoutDataInternal` では空配列を返し、クライアント側で必要になったタイミングで別途取得する設計になっているようです（`// 以下はクライアント側で必要になったタイミングで取得するため空配列を返す` のコメントより）。これにより、初期ロードのパフォーマンスを改善しています。
```