```markdown
---
source_hash: 904fd6498f6770e3833237cb82b71a55
---

# src/app/public/events/[token]/page.tsx の解説

## 1. 概要
このページは、特定のイベントへの出欠を、ログインせずに回答・閲覧できる公開ページです。
イベントの詳細情報、個人の出欠入力、および集計レポートを表示します。
URLに含まれるトークンによって、アクセス制御とデータ取得を行います。

## 2. 設計意図と役割
このファイルは、ユーザーがイベントへの出欠を簡単に入力・確認できるようにするための公開インターフェースを提供します。
アーキテクチャ上は、Next.jsのルーティング機能を利用して、動的なURL (`/[token]`) に対応するサーバーコンポーネントとして実装されています。
Supabaseをバックエンドとして利用し、認証トークン、イベント情報、メンバー情報、出欠データを取得・更新します。
UIコンポーネントとして、shadcn/uiのCard、Avatarなどを活用し、モダンで使いやすいインターフェースを実現しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[アクセス /events/[token]] --> B{パラメータからtokenを取得};
    B --> C[Supabase: attendance_tokensテーブルからevent_id, emailを取得];
    C --> D{tokenが無効な場合};
    D -- notFound --> E[404エラー表示];
    C --> F{tokenが有効な場合};
    F --> G[Supabase: eventsテーブルからイベント詳細とチーム情報を取得];
    G --> H{イベント情報が無効な場合};
    H -- notFound --> E;
    G --> I[ユーザーのメールアドレスと紐づくメンバー情報を取得];
    I -- パターンA: 直接メンバー --> J[Supabase: membersテーブルからメールで取得];
    I -- パターンB: 保護者経由 --> K[Supabase: profiles, family_usersテーブルから家族情報を取得];
    K --> L[Supabase: membersテーブルから家族IDで取得];
    J --> M[回答対象メンバーリスト (myChildren) を生成];
    L --> M;
    F --> N[Supabase: membersテーブルから全アクティブメンバーを取得];
    N --> O[統計用メンバーリスト (membersForStats) を生成];
    F --> P[Supabase: attendancesテーブルから全出欠データを取得];
    P --> Q[回答済み出欠データ (myAnswers) をMapに格納];
    P --> R[表示用出欠データ (formattedAttendances) を生成];
    M --> S[UI: 個別出欠入力コンポーネント (PublicAttendanceToggle) をレンダリング];
    Q --> S;
    O --> T[UI: 統計レポートコンポーネント (AttendanceStats) をレンダリング];
    P --> T;
    R --> U[UI: みんなの回答状況リスト (PublicAttendanceList) をレンダリング];
    P --> U;
    V[イベント詳細情報、出欠入力、レポートを表示];

    style E fill:#f9f,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント

-   **`createAdminClient()`**:
    *   **役割**: Supabaseのサービスロールキーを使用して、管理者権限でSupabaseクライアントを生成します。これにより、通常は制限される操作（例: `attendance_tokens`テーブルへのアクセス）が可能になります。
    *   **入出力**:
        *   入力: 環境変数 `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
        *   出力: Supabaseクライアントインスタンス (`createClient<Database>`)

-   **`PublicEventPage({ params }: { params: Promise<{ token: string }> })`**:
    *   **役割**:
        *   URLパラメータからイベントトークンを取得します。
        *   トークンを検証し、関連するイベント情報を取得します。
        *   ユーザー（トークン所有者）に関連するメンバー（子供）を特定します（直接または家族経由）。
        *   イベントの全メンバーと出欠データを取得し、統計情報やリスト表示用のデータを整形します。
        *   イベント情報、出欠入力コンポーネント、統計レポートコンポーネントをレンダリングします。
    *   **入出力**:
        *   入力: `{ params: Promise<{ token: string }> }` (URLパラメータ)
        *   出力: JSX要素 (Next.jsサーバーコンポーネントのレンダリング結果)

-   **`PublicAttendanceToggle`**: (インポート先: `./public-attendance-toggle`)
    *   **役割**: 特定のメンバーに対する出欠ステータス（参加/欠席/未定）とメモを入力・更新するクライアントコンポーネント。
    *   **props**: `token`, `memberId`, `initialStatus`, `initialNote`

-   **`PublicAttendanceList`**: (インポート先: `./public-attendance-list`)
    *   **役割**: イベントの全メンバーの出欠状況をリスト形式で表示するクライアントコンポーネント。
    *   **props**: `attendances`, `fMonth`, `fDay`, `gradeConfig`

-   **`AttendanceStats`**: (インポート先: `@/app/events/[id]/attendance-stats`)
    *   **役割**: イベントの出欠統計情報を計算・表示するコンポーネント。
    *   **props**: `members`, `attendances`, `fMonth`, `fDay`, `gradeConfig`, `teamCategory`

-   **`safeParseGradeConfig`**: (インポート先: `@/lib/type-guards`)
    *   **役割**: チームの `grade_config` を安全にパースし、型ガードを適用するユーティリティ関数。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    *   `attendance_tokens`: イベントへのアクセスを許可するトークン情報。`token`, `event_id`, `email` を参照。
    *   `events`: イベントの詳細情報。`id`, `title`, `start_at`, `location`, `description`, `team_id`, `target_grad_years`, `target_group_ids` などを参照。
    *   `teams`: イベントが属するチームの情報。`name`, `category`, `fiscal_year_start_month`, `fiscal_year_start_day`, `grade_config` などを参照。
    *   `profiles`: ユーザーの基本情報。`id`, `email` を参照。
    *   `family_users`: ユーザーと家族グループの関連情報。`user_id`, `family_id` を参照。
    *   `members`: チームメンバー情報。`id`, `name`, `avatar_url`, `email`, `team_id`, `graduation_year`, `status`, `role`, `family_id` などを参照。
    *   `attendances`: イベントへの出欠記録。`event_id`, `member_id`, `status`, `note` などを参照。
    *   `group_members`, `groups`: メンバーの所属グループ情報。`members` テーブルと結合して使用。

-   **インポートしている主要ライブラリ**:
    *   `@supabase/supabase-js`: Supabaseとの連携。
    *   `next/navigation`: ページナビゲーション（`notFound`）。
    *   `@/components/ui/*`: shadcn/uiのUIコンポーネント (Card, CardContent, CardHeader, CardTitle, Avatar, AvatarFallback, AvatarImage)。
    *   `lucide-react`: アイコンコンポーネント。
    *   `date-fns`: 日付フォーマット。
    *   `@/types/supabase`: Supabaseの型定義。
    *   `@/types/app`: アプリケーション固有の型定義 (`MemberForList`)。
    *   `@/lib/type-guards`: 型ガードユーティリティ (`safeParseGradeConfig`)。

-   **依存している環境変数**:
    *   `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    *   `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（サーバーサイドでのみ使用）。

## 6. セキュリティ・パフォーマンス上の注意点

*   **トークン検証**:
    *   `attendance_tokens` テーブルへのアクセスには `SUPABASE_SERVICE_ROLE_KEY` が必要です。このキーはクライアントサイドに漏洩しないよう、サーバーコンポーネント内でのみ使用してください。
    *   トークンが存在しない、または無効な場合は `notFound()` を呼び出し、リソースの漏洩を防ぎます。
*   **データ取得**:
    *   Supabaseからのデータ取得は、必要なカラムのみを選択し、重複取得を避けるようにしてください。
    *   `eq` や `in` などのクエリパラメータを適切に使用し、パフォーマンスを最適化してください。
*   **クライアントコンポーネントへのデータ渡し**:
    *   `PublicAttendanceToggle` や `PublicAttendanceList` などのクライアントコンポーネントには、必要なデータのみをpropsとして渡してください。
*   **認証**:
    *   このページはトークンベースの公開アクセスを想定していますが、機密性の高い情報の場合は、追加の認証フローや、より安全なトークン管理（有効期限、再発行など）を検討する必要があります。
*   **XSS対策**:
    *   ユーザー入力（`event.description`, `attendance.note` など）を表示する際は、XSS攻撃を防ぐために適切なエスケープ処理が行われていることを確認してください（Next.jsのデフォルトの挙動で基本的なエスケープは行われますが、`whitespace-pre-wrap` など特殊なレンダリングを行う場合は注意が必要です）。
```