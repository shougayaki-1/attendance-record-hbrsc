---
source_hash: e274e08c89bcbc86fb813cefe4fa7530
---

# dashboard-announcements.tsx の解説

## 1. 概要
このコンポーネントは、ログインユーザーに表示されるべき最新のお知らせをダッシュボードに表示します。
ユーザーの所属チームや家族構成、役割に基づいて、パーソナライズされた情報を届けます。
未読かつ表示条件に合致するお知らせのみを最大5件表示します。

## 2. 設計意図と役割
`DashboardAnnouncements` コンポーネントは、ユーザー中心のダッシュボード体験を提供する上で重要な役割を担います。
### 設計意図
*   **パーソナライズ**: ユーザーの属性（所属チーム、家族、役割）に基づいて、関連性の高いお知らせのみを表示することで、情報過多を防ぎ、ユーザーエンゲージメントを高めます。
*   **タイムリーな情報提供**: 最新のお知らせを優先的に表示し、未読のものに焦点を当てることで、重要な情報を見逃さないようにします。
*   **フロントエンドとバックエンドの分離**: サーバーサイドでデータ取得と初期フィルタリングを行い、クライアントサイドで動的な表示やインタラクションを担う `DashboardAnnouncementsClient` コンポーネントにデータを渡すことで、パフォーマンスと保守性を向上させます。

### 役割
*   **データ取得**: Supabaseからユーザーが所属するチームのお知らせ情報を取得します。
*   **表示条件判定**: ユーザーの役割、所属チーム、家族構成、お知らせのターゲット設定に基づき、表示すべきお知らせをサーバーサイドでフィルタリングします。
*   **クライアントコンポーネントへのデータ受け渡し**: フィルタリングされたお知らせリストとユーザーIDを `DashboardAnnouncementsClient` に渡します。
*   **UIのルートコンポーネント**: お知らせセクションのヘッダー（タイトル、すべて見るボタン）をレンダリングします。

### 使用技術
*   **Next.js (Server Components)**: サーバーサイドでのデータ取得とロジック実行により、初期ロードパフォーマンスを向上させます。
*   **Supabase**: データベースとして、お知らせ情報やユーザー関連のデータを管理します。
*   **Tailwind CSS / Shadcn/ui**: UIコンポーネントのスタイリングに利用し、一貫性のあるデザインを提供します。
*   **Lucide React**: アイコン表示に使用します。
*   **TypeScript**: 型安全性を確保し、コードの可読性と保守性を高めます。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: DashboardAnnouncements Component] --> B(Create Supabase Client);
    B --> C(Get User Context);
    C --> D{User Context Available?};
    D -- No --> E[Return null];
    D -- Yes --> F(Initialize Variables);
    F --> G(Fetch Announcements from Supabase);
    G --> H{Process and Filter Announcements};
    H -- For each Announcement --> I{Check Target Content};
    I -- isTargetContent Logic --> J{Is User Target?};
    J -- Yes --> K{Check Read Status & Schedule};
    J -- No --> L(Discard Announcement);
    K -- isRead? --> M(Discard Announcement);
    K -- isScheduled & Not Manageable --> N(Discard Announcement);
    K -- Valid for Display --> O(Add to Filtered List);
    H --> P(Take Top 5 Filtered Announcements);
    P --> Q(Render Section Header & DashboardAnnouncementsClient);
    Q --> R(Pass Announcements and User ID to Client);
    R --> S[End];
```

## 4. 主要な関数・コンポーネント
*   **`DashboardAnnouncements` (async function)**:
    *   **役割**: ダッシュボードのお知らせセクションのルートコンポーネント。サーバーサイドでデータを取得し、表示ロジックの一部を実行後、クライアントコンポーネントにデータを渡します。
    *   **入出力**:
        *   **入力**: なし（サーバーサイドで `getUserContext` からユーザー情報を取得）。
        *   **出力**: `React.JSX.Element` (お知らせセクションのUI)。nullを返す場合あり。
*   **`createClient`**:
    *   **役割**: Supabaseクライアントインスタンスを作成します。
    *   **入出力**:
        *   **入力**: なし。
        *   **出力**: `SupabaseClient` インスタンス。
*   **`getUserContext`**:
    *   **役割**: 現在のログインユーザーのコンテキスト情報（ユーザー、所属チームID、管理可能チームID、役割マップ、家族メンバー情報）を取得します。
    *   **入出力**:
        *   **入力**: なし。
        *   **出力**: `UserContext` オブジェクトまたはnull。
*   **`isTargetContent` (inner function)**:
    *   **役割**: 特定のお知らせが現在のユーザー（またはその家族）にとって表示対象となるかを判定します。コーチロールを持つか、ターゲット設定（卒業年、グループ）に合致するかをチェックします。
    *   **入出力**:
        *   **入力**: `item` (announcementオブジェクト), `ctx` (UserContext), `roleMap`, `familyMembers` (内部で参照)。
        *   **出力**: `boolean` (表示対象であれば `true`)。
*   **`DashboardAnnouncementsClient` (import)**:
    *   **役割**: サーバーコンポーネントから渡されたお知らせリストをクライアントサイドでレンダリングし、インタラクティブな表示（未読マークなど）を管理します。
    *   **入出力**:
        *   **入力**: `announcements` (表示対象のお知らせ配列), `currentUserId` (現在のユーザーID)。
        *   **出力**: クライアントサイドでお知らせリストを表示するUI。

## 5. データモデル・依存関係
### 利用しているSupabaseテーブル
*   `announcements`: お知らせの基本情報（タイトル、本文、作成日時、スケジュール日時、ターゲット設定など）。
*   `teams`: チーム情報（名称、ロゴURLなど）。`announcements` テーブルと `team_id` でリレーション。
*   `announcement_reads`: ユーザーがどのお知らせを既読にしたかの記録。`announcement_id` と `user_id` でリレーション。
*   (間接的に、`getUserContext` で利用されるテーブル群: `users`, `user_teams`, `teams`, `families`, `family_members`, `groups`, `group_members` など)

### インポートしている主要ライブラリ
*   `@supabase/supabase-js`: Supabaseとの連携。
*   `next/link`: クライアントサイドナビゲーション。
*   `next/server`: サーバーコンポーネント機能。
*   `lucide-react`: アイコンコンポーネント (`Bell`, `ArrowRight`)。
*   `@/components/ui/button`: Shadcn/uiのButtonコンポーネント。
*   `@/utils/supabase/server`: Supabaseクライアント（サーバーサイド用）の生成。
*   `@/lib/fetchers`: ユーザーコンテキスト取得 (`getUserContext`)。
*   `@/lib/permissions`: 権限チェック (`hasRole`)。
*   `@/types/app`: カスタムTypeScript型定義 (`AnnouncementWithTeam`)。
*   `@/components/dashboard-announcements-client`: クライアントサイドでお知らせリストをレンダリングするコンポーネント。

### 依存している環境変数
*   SupabaseのURLおよびanonキー（`createClient` 経由で利用されるため、明示的なコード上の依存はないが、実行環境で設定が必要）。

## 6. セキュリティ・パフォーマンス上の注意点
### セキュリティ
*   **RLS (Row Level Security)**: SupabaseのRLSポリシーが適切に設定されていることが前提となります。このコンポーネントは、ユーザーがアクセス権限を持つチームのお知らせのみを取得するはずですが、データベースレベルでのアクセス制御が最も重要です。
*   **データ取得範囲の制限**: `limit(20)` で取得件数を制限していますが、後続の `slice(0, 5)` でさらに絞り込んでいます。これは、データベースからのデータ取得量を抑え、クライアントへの転送量を削減する効果があります。
*   **ユーザーコンテキストの信頼性**: `getUserContext` が安全かつ正確にユーザー情報を取得していることが、パーソナライズロジックの正確性を担保します。

### パフォーマンス
*   **サーバーサイドレンダリング (SSR) / Server Components**: データ取得と初期フィルタリングをサーバーサイドで行うため、クライアント側でのDOM描画前に必要なデータが揃い、初期表示速度が向上します。
*   **データ取得の最適化**:
    *   `select()` で必要なカラムのみを指定する、あるいは `*` を使用していても、Supabase側で不要なデータは最小限にする。
    *   `in()`, `order()`, `limit()` を適切に使用し、データベースでの検索・ソート・件数制限を効率的に行います。
*   **クライアントコンポーネントへの委譲**: 表示ロジックの大部分（UIレンダリング、インタラクティブな状態管理）は `DashboardAnnouncementsClient` に委譲されており、サーバーコンポーネントの負荷を軽減しています。
*   **フィルタリングロジック**: `isTargetContent` 関数や `.filter()` メソッドでの絞り込みは、サーバーサイドで行われるため、クライアントに不要なデータを転送する前に処理されます。ただし、このロジックが複雑化するとサーバー負荷が増加する可能性があります。
*   **キャッシュ**: Next.jsのデータキャッシュ機構が適切に機能しているか確認が必要です。サーバーコンポーネントはデフォルトでキャッシュされるため、最新のデータが必要な場合は `cache: 'no-store'` などのオプションを検討する必要があります（このコードでは明示されていませんが、`getUserContext` などで設定されている可能性があります）。
*   **レンダリング**: 最終的な `announcements` 配列が最大5件に絞られているため、クライアントコンポーネントでのレンダリング負荷も低く抑えられます。
---