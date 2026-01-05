```markdown
---
source_hash: 77b730d7b9bcfe2e5e7a0175b87c18ed
---

# src/app/events/[id]/page.tsx の解説

## 1. 概要
このページは、特定のイベントの詳細を表示し、ユーザーの役割に応じて出欠確認やイベント管理機能を提供します。
イベント情報、参加者リスト、および個人の出欠確認フォームを表示します。
ログインユーザーは、自分の子供たちの出欠を管理したり、イベントの詳細を確認したりできます。

## 2. 設計意図と役割
このファイルは、Next.jsのApp Routerを使用して、動的なイベント詳細ページをサーバーサイドでレンダリングする役割を担います。
- **ユーザー認証と認可**: Supabaseを使用してユーザー認証を行い、イベント管理者権限を持つユーザーのみがイベント編集や未来のイベントの管理をできるようにします。
- **データ取得と表示**: Supabaseからイベント情報、チーム情報、参加者リスト、出欠状況などを取得し、構造化されたUIとして表示します。
- **コンポーネント連携**: 複数のUIコンポーネント（`AttendanceList`, `EditEventDialog`, `AddToCalendarButton`など）と連携し、機能を提供します。
- **国際化**: `date-fns`ライブラリを使用して、日付や時刻の表示を日本語にローカライズします。
- **レスポンシブデザイン**: Tailwind CSSと Shadcn UIコンポーネントを使用して、様々なデバイスで最適に表示されるUIを構築します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: EventDetailPage Request] --> B{Get Event ID from params};
    B --> C[Create Supabase Client];
    C --> D[Get Authenticated User];
    D --> E{User Logged In?};
    E -- No --> F[Redirect to /login];
    E -- Yes --> G[Fetch Event and Team Data from Supabase];
    G --> H{Event or Team Found?};
    H -- No --> I[notFound()];
    H -- Yes --> J[Determine User Role (Owner, Admin, Manager, General)];
    J --> K{Is Event Scheduled and User is not Admin/Owner?};
    K -- Yes --> L[notFound()];
    K -- No --> M[Fetch Additional Data in Parallel];
    M --> M1[Location Templates];
    M --> M2[Description Templates];
    M --> M3[Members Data];
    M --> M4[Attendances Data];
    M --> M5[Family User Data];
    M --> M6[Staff User IDs & Family IDs];
    M1 --> N[Process and Filter Members];
    M2 --> N;
    M3 --> N;
    M4 --> N;
    M5 --> N;
    M6 --> N;
    N --> O[Determine My Children for Attendance Toggle];
    O --> P[Render UI Components];
    P --> P1[Event Details Card];
    P1 --> P1a[Title, Badges];
    P1 --> P1b[Date, Time, Location];
    P1 --> P1c[Description];
    P1 --> P1d[Action Buttons (Add to Calendar, Edit)];
    P --> P2[Attendance Input for Children Card];
    P2 --> P2a[Iterate through myChildren];
    P2 --> P2b[AttendanceToggle Component];
    P --> P3[AttendanceList Component];
    P3 --> P3a[Display all Members and their Attendance];
    P3 --> P3b[Conditional Rendering based on User Role];
    P --> Q[End: Rendered Page];
```

## 4. 主要な関数・コンポーネント

- **`EventDetailPage({ params }: { params: Promise<{ id: string }> })`**:
    - **役割**: イベント詳細ページを表示するためのメインの非同期Reactコンポーネント。URLからイベントIDを取得し、必要なデータをフェッチしてUIを構築します。
    - **入力**: `params` - URLパラメータ `{ id: string }` を含むPromise。
    - **出力**: サーバーサイドレンダリングされたReact要素（HTML）。

- **`createClient()`**:
    - **役割**: Supabaseクライアントインスタンスを作成します。
    - **入力**: なし。
    - **出力**: Supabaseクライアントインスタンス。

- **`supabase.auth.getUser()`**:
    - **役割**: 現在ログインしているユーザーの情報を取得します。
    - **入力**: なし。
    - **出力**: `data: { user }` オブジェクト。

- **`supabase.from("events").select("*, teams(*)").eq("id", id).single()`**:
    - **役割**: 指定されたIDのイベント情報と、そのイベントが所属するチーム情報を取得します。
    - **入力**: `id` (イベントID)。
    - **出力**: イベントとチームのデータオブジェクト。

- **`supabase.from("team_admins").select("role").eq("team_id", event.team_id).eq("user_id", user.id).single()`**:
    - **役割**: ログインユーザーが特定のチームの管理者であるかを確認し、そのロールを取得します。
    - **入力**: `event.team_id`, `user.id`。
    - **出力**: 管理者ロール情報。

- **`Promise.all([...])`**:
    - **役割**: 複数のSupabaseクエリを並行して実行し、データ取得を効率化します。
    - **取得データ**: `location_templates`, `description_templates`, `members`, `attendances`, `family_users`。

- **`safeParseGradeConfig(teamData.grade_config)`**:
    - **役割**: チームの学年設定設定を安全にパース（解析）します。型ガードとして機能し、不正なデータからアプリケーションを保護します。
    - **入力**: `teamData.grade_config` (JSON形式の可能性あり)。
    - **出力**: パースされた学年設定オブジェクト、またはエラー。

- **`format(date, "yyyy年M月d日 (E)", { locale: ja })`**:
    - **役割**: `date-fns` ライブラリを使用して、日付を指定された日本語フォーマット（例: "2023年10月27日 (金)"）に変換します。
    - **入力**: `Date` オブジェクト, フォーマット文字列, ロケールオブジェクト (`ja`)。
    - **出力**: フォーマットされた日付文字列。

- **`AttendanceList`**:
    - **役割**: イベントの参加者リストとそれぞれの出欠状況を表示する子コンポーネント。
    - **入力**: `eventId`, `members`, `attendances`, `userRole`, `fMonth`, `fDay`, `gradeConfig`, `teamCategory`。

- **`EditEventDialog`**:
    - **役割**: イベント情報を編集するためのモーダルダイアログを表示する子コンポーネント。管理者権限を持つユーザーのみ表示されます。
    - **入力**: `event`, `teamConfig`, `locationTemplates`, `descriptionTemplates`, `team`。

- **`AddToCalendarButton`**:
    - **役割**: イベントをカレンダーに追加するためのボタンコンポーネント。
    - **入力**: `event`。

- **`LinkifiedText`**:
    - **役割**: テキスト中のURLやメールアドレスをリンク化して表示するコンポーネント。
    - **入力**: `content` (表示するテキスト)。

- **`AttendanceToggle`**:
    - **役割**: 特定のメンバーの出欠状況（出欠、欠席、未定）を切り替えるためのコンポーネント。
    - **入力**: `eventId`, `memberId`, `initialStatus`, `initialNote`。

- **`Avatar`, `AvatarImage`, `AvatarFallback`**:
    - **役割**: ユーザーのプロフィール画像やイニシャルを表示するUIコンポーネント。
    - **入力**: `src` (画像URL), `alt` (画像代替テキスト), `fallback` (イニシャル)。

- **`Badge`**:
    - **役割**: チーム名やイベントのステータス（予約中、対象限定など）を示すラベル。
    - **入力**: `variant`, `className`, `children`。

- **`Card`, `CardContent`, `CardHeader`, `CardTitle`, `CardFooter`**:
    - **役割**: コンテンツを構造化し、視覚的にグループ化するためのUIコンポーネント。
    - **入力**: `className`, `children`。

## 5. データモデル・依存関係

**利用しているSupabaseテーブル**:
- `events`: イベント情報 (id, title, start_at, end_at, location, location_url, description, team_id, scheduled_at, target_grad_years, ...)。
- `teams`: チーム情報 (id, name, fiscal_year_start_month, fiscal_year_start_day, grade_config, owner_id, category, event_type_config, ...)。
- `team_admins`: チーム管理者情報 (user_id, team_id, role)。
- `location_templates`: 場所のテンプレート。
- `description_templates`: 説明文のテンプレート。
- `members`: メンバー情報 (id, team_id, name, graduation_year, avatar_url, status, family_id, role, ...)。
- `group_members`: メンバーとグループの関連情報。
- `groups`: グループ情報 (id, name)。
- `attendances`: 出欠情報 (event_id, member_id, status, note, ...)。
- `family_users`: ユーザーと家族の関連情報 (user_id, family_id)。

**インポートしている主要ライブラリ**:
- `next/navigation` (notFound, redirect): ルーティングとページ遷移制御。
- `date-fns` (format, ja): 日付フォーマットと国際化。
- `lucide-react` (MapPin, Clock, Smile): アイコンコンポーネント。
- `@/utils/supabase/server`: Supabaseクライアント（サーバーサイド用）の生成。
- `@/components/ui/*`: Shadcn UIコンポーネント（Card, Badge, Avatarなど）。
- `@/lib/permissions`: ユーザーロールと権限管理ロジック。
- `@/lib/type-guards`: 型ガード関数 (e.g., `safeParseGradeConfig`)。

**依存している環境変数**:
- (このファイル単体で直接参照している環境変数は見られませんが、Supabaseクライアントの初期化には `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` が必要です。これらは `utils/supabase/server.ts` などで参照されていると推測されます。)

## 6. セキュリティ・パフォーマンス上の注意点
- **認証**: `createClient()` はサーバーサイドでのみ使用され、認証されたユーザーのみがアクセスできることを前提としています。`if (!user) redirect("/login");` により未認証ユーザーはログインページにリダイレクトされます。
- **認可**: `userRole` の判定と `canManageEvent` フラグにより、イベントの編集権限や未来のイベントへのアクセス制限が適切に行われています。
- **404 Not Found**: 存在しないイベントIDへのアクセスや、未来のスケジュールされたイベントに権限なくアクセスしようとした場合に `notFound()` が呼び出され、適切な404ページが表示されます。
- **データ取得**: 複数のSupabaseクエリが `Promise.all` で並列実行されており、データ取得のパフォーマンスが向上しています。
- **型安全性**: `safeParseGradeConfig` のような型ガードを使用し、不正なデータによるエラーを防いでいます。
- **SQL Injection**: Supabaseのクライアントライブラリを使用しているため、基本的なSQLインジェクション対策は施されています。ただし、動的なクエリ構築には注意が必要です。
- **クライアント vs サーバー**: このページはサーバーコンポーネントとしてレンダリングされるため、初期ロード時のパフォーマンスは良好ですが、クライアントサイドのインタラクティブな操作（出欠トグルなど）は、クライアントコンポーネント（`AttendanceToggle`, `EditEventDialog`など）に委譲されています。
```