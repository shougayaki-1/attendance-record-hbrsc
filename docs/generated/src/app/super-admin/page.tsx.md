```markdown
---
source_hash: 2ca3f40a24dcaf31168470dcd41e4da8
---

# src/app/super-admin/page.tsx の解説

## 1. 概要
このページは、システム全体のスーパーアドミン権限を持つユーザーのみがアクセスできる管理ダッシュボードです。
チームの総数、GAS連携有効チーム数、有料プラン契約チーム数といった統計情報を表示し、各チームの詳細一覧を管理できます。

## 2. 設計意図と役割
この`page.tsx`ファイルは、Next.jsのApp Routerにおけるサーバーサイドレンダリング（SSR）を利用したスーパーアドミン向けの管理画面を構築します。
主な役割は以下の通りです。

*   **権限管理**: `isSuperAdmin`アクションを呼び出し、アクセス権限のないユーザーはトップページへリダイレクトさせます。
*   **データ集計・表示**: `getAllTeamsForAdmin`アクションで取得したチームデータを基に、統計情報（総チーム数、GAS有効チーム数、Proプラン契約数）を計算し、カード形式で表示します。
*   **チーム一覧表示**: 全チームのリストをテーブル形式で表示し、各行はクライアントコンポーネント`AdminTeamRow`でレンダリングされます。これにより、リストのインタラクティブな操作（ソート、フィルタリングなど）を効率的に実装できます。
*   **UIコンポーネント**: Shadcn/uiの`Card`, `Table`, `Badge`コンポーネントを活用し、統一感のあるモダンなUIを提供します。
*   **動的レンダリング**: `export const dynamic = 'force-dynamic';` を指定し、常に最新のデータを取得してページをレンダリングします。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[User Request for /super-admin] --> B{isSuperAdmin() Check};
    B -- True --> C[Fetch all teams data: getAllTeamsForAdmin()];
    B -- False --> D[Redirect to /];
    C --> E[Render Super Admin Dashboard];
    E --> F[Display Stats Cards];
    E --> G[Display Team List Table];
    G --> H[Map teams to AdminTeamRow components];
    H --> I[Each AdminTeamRow renders team details];
```

## 4. 主要な関数・コンポーネント

*   **`SuperAdminPage` (React Server Component)**:
    *   **役割**: スーパーアドミンダッシュボードのメインUIをサーバーサイドでレンダリングします。権限チェック、データ取得、統計情報計算、テーブル表示のオーケストレーションを行います。
    *   **入出力**:
        *   **入力**: なし (サーバーサイドでアクション経由でデータ取得)
        *   **出力**: サーバーサイドレンダリングされたHTML
*   **`isSuperAdmin()` (from "@/actions/super-admin-actions")**:
    *   **役割**: 現在のユーザーがスーパーアドミン権限を持っているかどうかを検証します。
    *   **入出力**:
        *   **入力**: なし (認証コンテキストからユーザー情報を取得)
        *   **出力**: `Promise<boolean>` (権限があれば `true`、なければ `false`)
*   **`getAllTeamsForAdmin()` (from "@/actions/super-admin-actions")**:
    *   **役割**: 管理用途で必要な全チームのデータを取得します。
    *   **入出力**:
        *   **入力**: なし
        *   **出力**: `Promise<Array<Team>>` (各`Team`オブジェクトは `id`, `name`, `owner`, `member_count`, `created_at`, `billing_plan`, `is_gas_enabled` などのプロパティを持つと想定される)
*   **`AdminTeamRow` (from "./admin-team-row")**:
    *   **役割**: チーム一覧テーブルの各行をクライアントサイドでレンダリング・管理します。インタラクティブな操作（例：詳細表示、編集ボタンなど）はこのコンポーネントで実装されることを想定しています。
    *   **入出力**:
        *   **入力**: `team: Team` (個々のチームデータオブジェクト)
        *   **出力**: テーブルの1行分のUI

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   `teams`: チーム情報（`id`, `name`, `owner`, `billing_plan`, `is_gas_enabled`, `created_at` など）
    *   `users`: チームオーナー情報（`id`, `email` など）
    *   (その他、`members`テーブルなど、`getAllTeamsForAdmin`アクションでJoinされる可能性のあるテーブル)
*   **インポートしている主要ライブラリ**:
    *   `next/navigation`: `redirect` 関数 (ページ遷移用)
    *   `@/actions/super-admin-actions`: サーバーアクション（権限チェック、データ取得）
    *   `@/components/ui/...`: Shadcn/uiのUIコンポーネント (`Card`, `CardContent`, `CardHeader`, `CardTitle`, `Table`, `TableBody`, `TableCell`, `TableHead`, `TableHeader`, `TableRow`, `Badge`)
    *   `lucide-react`: アイコン (`ShieldAlert`, `Users`)
    *   `date-fns`: 日付フォーマット (`format`)
*   **依存している環境変数**:
    *   (明示的な環境変数の使用は見られませんが、認証情報やSupabaseクライアントの初期化には、`.env`ファイル等で定義された環境変数に依存していると考えられます。)

## 6. セキュリティ・パフォーマンス上の注意点

*   **権限チェックの徹底**: `isSuperAdmin()` による権限チェックは必須です。このチェックが不十分だと、意図しないユーザーが管理画面にアクセスする可能性があります。
*   **サーバーアクションの利用**: データの取得や状態変更は、セキュリティとスケーラビリティのためにサーバーアクション (`@/actions/*`) を介して行うことが推奨されます。
*   **動的レンダリング (`force-dynamic`)**: 常に最新のチーム情報を表示するために `force-dynamic` が指定されています。これにより、ページ表示のたびにサーバーサイドでデータが再取得されます。頻繁に更新されるデータでない場合や、パフォーマンスが重要な場合は、静的生成(`generateStaticParams`)やキャッシュ戦略の検討も有効です。
*   **クライアントコンポーネントへの分離**: チーム一覧の各行を`AdminTeamRow`としてクライアントコンポーネントに分離しているのは、インタラクティブな操作（状態管理、イベントハンドリング）を効率的に行うための良い設計です。ただし、クライアントサイドでのデータ過多や、不要な再レンダリングに注意が必要です。
*   **データ取得の最適化**: `getAllTeamsForAdmin`アクションで取得するデータは、UI表示に必要な最小限に絞ることで、パフォーマンスの向上とデータ転送量の削減が期待できます。
*   **SQLインジェクション対策**: サーバーアクション内でデータベースクエリを実行する際は、ORMやクエリビルダーの安全なAPIを使用し、SQLインジェクションのリスクを排除してください。
```