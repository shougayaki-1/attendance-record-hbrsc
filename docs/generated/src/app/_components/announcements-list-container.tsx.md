```markdown
---
source_hash: 431107cfa69baaef8cf6554b5e220ab6
---

# announcements-list-container.tsx の解説

## 1. 概要
このコンポーネントは、ログインユーザーが所属するチームの最新のお知らせ一覧を表示するためのコンテナです。
お知らせの取得、フィルタリング、およびページネーション表示のロジックを管理します。
ユーザーの権限や所属チームに基づいて、表示されるお知らせが動的に調整されます。

## 2. 設計意図と役割
`AnnouncementsListContainer` は、お知らせ一覧表示機能におけるサーバーサイドのデータ取得とロジック処理を担当するリアクティブなコンテナコンポーネントです。
クライアントサイドのUIコンポーネント（`InformationClient` および `PaginationControls`）に、整形・フィルタリングされたお知らせデータとページネーション情報を提供することを主な目的としています。
これにより、UIコンポーネントは純粋な表示ロジックに集中でき、ビジネスロジックの分離が促進されます。

**使用技術スタックの意図:**

*   **Next.js (React Server Components):** サーバーサイドでのデータ取得とレンダリングにより、初期表示速度の向上とSEO対策を可能にします。
*   **Supabase:** バックエンドサービスとして、データベース（`announcements`, `teams`, `announcement_reads`）へのアクセスと認証機能を提供します。
*   **TypeScript:** 静的型付けにより、コードの堅牢性と保守性を高めます。
*   **`@/utils/supabase/server`:** Supabaseクライアントのサーバーサイドインスタンスを安全に生成します。
*   **`@/lib/fetchers`:** ユーザーコンテキスト（所属チーム、権限など）を取得するためのユーティリティ関数です。
*   **`@/lib/permissions`:** ユーザーのロールに基づいた権限チェックを行うためのユーティリティ関数です。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Start: AnnouncementsListContainer props (page, per_page)] --> B{Create Supabase Client};
    B --> C{Get User Context};
    C --> D{Check if User Context exists};
    D -- No --> E[Return null];
    D -- Yes --> F[Extract user, allTeamIds, manageableTeamIds, roleMap, familyMembers];
    F --> G{Check if allTeamIds is not empty};
    G -- No --> H[Initialize announcements, totalCount, myTeams to empty];
    G -- Yes --> I[Fetch user's teams from Supabase];
    I --> J[Set myTeams];
    J --> K[Calculate pagination range (start, end)];
    K --> L[Fetch announcements from Supabase];
    L --> M[Store totalCount];
    M --> N[Define isTarget function (filtering logic)];
    N --> O[Map and filter raw announcements using isTarget];
    O --> P[Set announcements];
    H --> Q[Render InformationClient and PaginationControls];
    P --> Q;
    M --> Q;
    J --> Q;
    F -- user.id --> Q;
```

## 4. 主要な関数・コンポーネント

*   **`AnnouncementsListContainer({ page, per_page }: Props)`**:
    *   **役割**: お知らせ一覧表示のコンテナコンポーネント。サーバーサイドでデータを取得・加工し、クライアントサイドコンポーネントに渡します。
    *   **入力**:
        *   `page`: 現在表示しているページ番号 (number)。
        *   `per_page`: 1ページあたりの表示件数 (number)。
    *   **出力**: `InformationClient` と `PaginationControls` コンポーネントを含む JSX。
    *   **内部ロジック**:
        1.  Supabaseクライアントの生成。
        2.  ユーザーコンテキストの取得。
        3.  ユーザーが所属するチームの情報を取得。
        4.  ページネーションに基づいた範囲で、関連するお知らせと既読情報をSupabaseから取得。
        5.  `isTarget` 関数を用いて、表示対象となるお知らせをフィルタリング。
        6.  `InformationClient` に表示用お知らせリスト、所属チームリスト、現在のユーザーIDを渡す。
        7.  `PaginationControls` にページネーションの制御情報（次ページ・前ページ有無、総件数）を渡す。

*   **`isTarget(item: any)`**:
    *   **役割**: 個々のお知らせが現在のユーザーにとって表示対象となるかを判定する内部ヘルパー関数。
    *   **入力**: お知らせのデータオブジェクト (`item`)。
    *   **出力**: 表示対象であれば `true`、そうでなければ `false` (boolean)。
    *   **判定ロジック**:
        1.  ユーザーが管理者権限を持つチームのお知らせは常に表示。
        2.  予約投稿されており、かつ投稿日時が未来の場合は非表示。
        3.  ユーザーがコーチ権限を持つチームのお知らせは表示。
        4.  お知らせのターゲット設定（卒業年度、グループ）が存在しない場合は表示。
        5.  ユーザーの子供が、お知らせのターゲット卒業年度またはターゲットグループに合致する場合に表示。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   `users`: ユーザー情報（`getUserContext` で使用）。
    *   `teams`: チーム情報（ID、名前、ロゴURL）。
    *   `announcements`: お知らせ情報（内容、作成日時、予約投稿日時、ターゲット設定など）。
    *   `announcement_reads`: お知らせの既読記録（`user_id`）。
    *   `family_members`: ユーザーの家族（子供）情報（所属チーム、卒業年度、所属グループ）。
    *   `groups`: グループ情報（`family_members` から参照される）。
    *   `group_members`: グループとメンバーの関連情報（`family_members` から参照される）。

*   **インポートしている主要ライブラリ・モジュール**:
    *   `@/utils/supabase/server`: Supabaseクライアント（サーバーサイド用）の生成。
    *   `@/app/information/information-client`: お知らせ一覧とチーム情報を表示するクライアントコンポーネント。
    *   `@/components/ui/pagination-controls`: ページネーションUIコンポーネント。
    *   `@/lib/fetchers`: `getUserContext` 関数（ユーザーコンテキスト取得）。
    *   `@/lib/permissions`: `hasRole` 関数（ロールチェック）。
    *   `@/types/app`: `AnnouncementWithTeam` 型定義。

*   **依存している環境変数**:
    *   Supabaseの接続情報（`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` など、`createClient` 関数内で利用）。

## 6. セキュリティ・パフォーマンス上の注意点

*   **セキュリティ**:
    *   **RLS (Row Level Security)**: SupabaseのRLSポリシーが適切に設定されていることを前提としています。このコンポーネントは、ユーザーの所属チームや権限に基づいてデータを取得しますが、データベースレベルでのアクセス制御が最重要です。
    *   **認証**: `getUserContext` は認証されたユーザーのみが利用できることを想定しています。未認証ユーザーは `null` を返すため、安全に処理されています。
    *   **入力バリデーション**: `page` および `per_page` パラメータは、サーバーサイドで直接使用されるため、不正な値（例: 負数）が設定されないように、必要に応じてバリデーションを追加することを検討してください。

*   **パフォーマンス**:
    *   **サーバーサイドレンダリング**: React Server Components を使用しているため、初期ロード時のパフォーマンスは良好です。
    *   **データ取得**:
        *   お知らせの取得はページネーション（`range`）とチームIDによるフィルタリング (`in`) で最適化されています。
        *   `announcement_reads` は、各お知らせごとにサブクエリではなく、`select` 句に含めることで1回のクエリで取得しようとしていますが、データ量によってはパフォーマンスに影響する可能性があります。大量のお知らせや大量の既読データがある場合は、別途最適化（例: `announcement_reads` をクライアントサイドで個別に取得するなど）を検討してください。
    *   **フィルタリング**: `isTarget` 関数は、取得した全件に対して実行されます。取得件数を必要最小限に抑えることで、この関数の負荷も軽減されます。
    *   **キャッシュ**: Next.js のデータキャッシュ戦略（Fetch API のデフォルト挙動や `cache` オプション）を適切に活用することで、同一リクエスト内での重複取得を防ぎ、パフォーマンスを向上させることができます。
```