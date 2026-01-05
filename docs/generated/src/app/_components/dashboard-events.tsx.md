```markdown
---
source_hash: 4fac2865f0636592dac2e96db0f74cd4
---

# dashboard-events.tsx の解説

## 1. 概要
このコンポーネントは、ユーザーが所属するチームの今後のイベントスケジュールを表示します。
参加チームがない場合はその旨を通知し、イベントがない場合でも適切な表示を行います。
クライアントサイドでのインタラクションは `DashboardEventsClient` コンポーネントに委譲されます。

## 2. 設計意図と役割
ユーザーのダッシュボードに、関連性の高いイベント情報を迅速に提供することを目的としています。
`getUserContext` を利用してユーザーの所属チーム、権限、家族情報を取得し、それに基づいて表示するイベントをフィルタリングします。
Supabase からイベントデータを取得し、クライアントサイドで動的な表示を行うための準備をサーバーサイドで行います。
Next.js のサーバーコンポーネントとして実装することで、初期ロード時のパフォーマンス向上とSEO対策を図っています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[DashboardEvents コンポーネント開始] --> B{Supabaseクライアント生成};
    B --> C[ユーザーコンテキスト取得];
    C --> D{参加チームは存在するか?};
    D -- No --> E[参加チームなしメッセージ表示];
    D -- Yes --> F[ユーザー、チームID、権限、家族情報を取得];
    F --> G[今日の開始時刻と現在時刻を設定];
    G --> H[Supabase: eventsテーブルからデータ取得];
    H -- 取得条件 --> I[所属チームID、今日以降の開始時刻、昇順ソート、最大20件];
    H --> J[取得データ: events, teams, attendances];
    J --> K{イベントフィルタリングロジック};
    K --> L[isTargetContent 関数: 役割、対象学年/グループに基づいてフィルタリング];
    K --> M[Client側フィルタリング: 予定時刻が未来で、管理権限がない場合は除外];
    K --> N[取得イベントを EventWithTeam 型にマッピング];
    N --> O[フィルタリングされたイベントを最大5件に絞り込む];
    O --> P[DashboardEventsClient コンポーネントにイベントデータを渡してレンダリング];
    P --> Q[スケジュールセクション表示 (タイトル、すべて見るボタン)];
```

## 4. 主要な関数・コンポーネント
- **`DashboardEvents()`**:
    - **役割**: ユーザーのダッシュボードに表示するイベントスケジュールをサーバーサイドで取得・整形し、クライアントコンポーネントに渡す。
    - **入出力**:
        - **入力**: なし (サーバーサイドコンポーネント)
        - **出力**: JSX (イベントスケジュールセクション、または参加チームがない旨のメッセージ)
- **`getUserContext()`**:
    - **役割**: ログイン中のユーザーのチーム情報、権限、家族構成などのコンテキスト情報を取得する。
    - **入出力**: `UserContext` オブジェクト (ユーザー情報、所属チームIDリスト、管理可能チームIDセット、役割マップ、家族メンバーリストなど)
- **`createClient()`**:
    - **役割**: Supabase のサーバーサイドクライアントを生成する。
    - **入出力**: Supabase クライアントインスタンス
- **`hasRole(role: string, requiredRole: string)`**:
    - **役割**: 指定された役割が、要求される権限を持っているかどうかを判定する。
    - **入出力**:
        - **入力**: `role` (現在のユーザーの役割), `requiredRole` (要求される権限。例: 'coach')
        - **出力**: boolean (権限があれば true)
- **`isTargetContent(item: any)`**:
    - **役割**: イベントが現在のユーザーまたはその家族メンバーにとって関連性があるかを判定する。
    - **入出力**:
        - **入力**: `item` (イベントオブジェクト)
        - **出力**: boolean (関連性があれば true)
- **`DashboardEventsClient`**:
    - **役割**: `DashboardEvents` コンポーネントから渡されたイベントデータをクライアントサイドでレンダリングし、インタラクティブな機能を提供する。
    - **入出力**:
        - **入力**: `events` (表示するイベントの配列), `currentUserId` (現在のユーザーID), `familyMembers` (家族メンバーリスト)
        - **出力**: JSX (イベントリストの表示)

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `events`: イベント情報 (start_at, team_id, target_grad_years, target_group_ids, scheduled_at など)
    - `teams`: チーム情報 (name, logo_url)
    - `attendances`: イベントへの参加状況 (status, note, member_id)
- **インポートしている主要ライブラリ**:
    - `next/link`: クライアントサイドナビゲーション用
    - `lucide-react`: アイコンコンポーネント (CalendarDays, ArrowRight)
    - `@/components/ui/button`: UIボタンコンポーネント
    - `@/utils/supabase/server`: Supabase サーバーサイドクライアント生成用
    - `@/lib/fetchers`: ユーザーコンテキスト取得用 (`getUserContext`)
    - `@/lib/permissions`: 権限チェック用 (`hasRole`)
    - `src/app/_components/dashboard-events-client`: クライアントサイド表示用コンポーネント
    - `src/types/app`: 型定義 (EventWithTeam)
- **依存している環境変数**:
    - Supabaseの認証情報 (設定ファイル `utils/supabase/server` 内で参照される)

## 6. セキュリティ・パフォーマンス上の注意点
- **RLS (Row Level Security)**: Supabase の RLS を適切に設定し、ユーザーが自身の所属チームや権限に基づいたイベントのみにアクセスできるようにする必要があります。このコードでは、Supabase クエリ (`.in("team_id", allTeamIds)`) でチームIDによるフィルタリングを行っていますが、より詳細なアクセス制御は RLS で行うべきです。
- **データ取得**: `limit(20)` を使用して取得するイベント数を制限していますが、`slice(0, 5)` でさらにクライアントに渡す数を絞っています。これにより、初期表示のパフォーマンスを向上させています。
- **キャッシュ**: Next.js のサーバーコンポーネントはデフォルトでキャッシュされます。`getUserContext` や Supabase クエリの結果が頻繁に変わる場合は、キャッシュ戦略を検討する必要があります（例: `fetch` の `cache: 'no-store'` オプションなど）。
- **型安全性**: `rawEvents` や `e` は `any` 型として扱われています。`EventWithTeam` 型へのマッピング時に `as EventWithTeam` とキャストしていますが、より厳密な型チェックを行うことで、ランタイムエラーのリスクを低減できます。特に、`item.target_grad_years!` や `child.group_members` のような非nullアサーション (`!`) は、データ構造が保証されている場合にのみ使用してください。
- **脆弱性**: `isTargetContent` 関数内の `item.target_grad_years!.includes(child.graduation_year)` や `childGroups.some((gid: string) => item.target_group_ids!.includes(gid))` のような部分では、`item.target_grad_years` や `item.target_group_ids` が `null` や `undefined` でないことを前提としています。`if (!hasGradTarget && !hasGroupTarget) return true;` の条件分岐などで考慮されていますが、予期しないデータ構造に対する堅牢性を高めるために、nullチェックをより明示的に行うことを推奨します。
```