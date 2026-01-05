```markdown
---
source_hash: a24effe45d9d5a5b176bb59ef020fd11
---

# src/app/invite/member/[token]/page.tsx の解説

## 1. 概要
このページは、特定の招待トークンを受け取り、ユーザーがチームへの招待を承諾または拒否するためのUIを提供します。招待の有効性を確認し、ログインしていないユーザーはログインページへリダイレクトします。

## 2. 設計意図と役割
このコンポーネントは、Next.js App Router を利用したサーバーコンポーネントとして実装されています。役割は、メンバー招待フローの最終段階を担うことです。
- **招待の検証**: Supabase の `member_invitations` テーブルから招待情報を取得し、有効期限や使用済みでないかを確認します。
- **ユーザー認証**: ユーザーがログインしているかを確認し、未ログインの場合はログインページへ誘導します。
- **UI表示**: 招待の詳細（チーム名、対象メンバー、権限）を表示し、参加ボタンを提供します。
- **状態管理**: 招待が無効な場合や、既にチームに参加している場合のシナリオも考慮し、適切なメッセージを表示します。
- **API連携**: `acceptMemberInvite` アクションを呼び出し、招待の承諾処理を行います。

使用している技術スタックは以下の通りです。
- **Next.js (App Router)**: サーバーコンポーネント、ルーティング、メタデータ生成。
- **Supabase**: 認証、データベース（招待情報、チーム情報、メンバー情報管理）。
- **shadcn/ui**: UIコンポーネント（Card, Buttonなど）の提供。
- **Lucide React**: アイコン描画。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[ページアクセス: /invite/member/[token]] --> B{URLからtokenを取得};
    B --> C[Supabaseクライアント生成];
    C --> D{ユーザー認証状態を確認};
    D -- 未ログイン --> E[ログインページへリダイレクト];
    D -- ログイン済み --> F[Admin Supabaseクライアント生成];
    F --> G{招待の有効性を確認};
    G -- 無効/期限切れ --> H{既存招待の確認};
    H -- 招待なし --> I[無効なリンク表示];
    H -- 招待あり --> J{ユーザーが既にチームに参加済みか確認};
    J -- 参加済み --> K[既に参加済み表示];
    J -- 未参加 --> I;
    G -- 有効 --> L[招待詳細取得 (teams, members)];
    L --> M[招待情報UI表示];
    M --> N[参加ボタン (form action)];
    N -- 招待承諾アクション --> O[acceptMemberInvite(token)];
    O -- 成功 --> P[ホームへリダイレクト];
    O -- 失敗 --> Q[エラーメッセージ表示 / tokenページへリダイレクト];

    E --> |with token| Login(login?next=/invite/member/[token]);
    I --> |redirect| Home(home);
    K --> |redirect| Home(home);
```

## 4. 主要な関数・コンポーネント

- **`createAdminClient()`**:
    - **役割**: サービスロールキーを使用してSupabaseクライアントを初期化します。これは、認証なしでバックエンド操作（招待情報の直接取得など）を行うために使用されます。
    - **入出力**:
        - 入力: なし
        - 出力: `SupabaseClient<Database>` インスタンス

- **`generateMetadata({ params }: Props): Promise<Metadata>`**:
    - **役割**: ページコンポーネントがレンダリングされる前に、ページのメタデータを生成します。招待トークンからチーム名を取得し、タイトルと説明を設定します。メタデータ生成時は、招待の有効期限切れでもチーム名を表示できるよう、条件を緩和しています。
    - **入出力**:
        - 入力: `{ params: Promise<{ token: string }> }`
        - 出力: `Promise<Metadata>` (title, description など)

- **`MemberInvitePage({ params }: Props)`**:
    - **役割**: メインのページコンポーネント。招待トークンを処理し、ユーザー認証、招待の有効性チェック、UI表示、招待承諾アクションの実行を行います。
    - **入出力**:
        - 入力: `{ params: Promise<{ token: string }> }`
        - 出力: JSX (UIコンポーネント)

## 5. データモデル・依存関係

- **利用しているSupabaseテーブル**:
    - `member_invitations`: 招待情報（トークン、有効期限、使用日時、対象メンバーID、権限、チームIDなど）を格納。
    - `teams`: チーム情報（チーム名など）を格納。`member_invitations` と `team_id` でリレーション。
    - `members`: チーム内のメンバー情報（名前など）を格納。`member_invitations` の `target_member_ids` とリレーション。
    - `team_admins`: ユーザーがチームの管理者であるかを確認するために使用。
    - `family_users`: ユーザーが保護者として紐づいているかを確認するために使用。
    - `members` (with `family_id`): 保護者がチームのメンバー（子供など）として紐づいているかを確認するために使用。

- **インポートしている主要ライブラリ**:
    - `@supabase/supabase-js`: Supabaseクライアント。
    - `next/navigation`: `redirect` 関数。
    - `next/headers`: `cookies` (implied by `createClient`).
    - `@/actions/member-invite-actions`: 招待承諾処理を行うサーバーアクション。
    - `@/components/ui/*`: shadcn/uiのUIコンポーネント。
    - `lucide-react`: アイコン。
    - `next`: `Metadata` 型。

- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    - `SUPABASE_SERVICE_ROLE_KEY`: Supabaseのサービスロールキー（サーバーサイドでのみ使用）。

## 6. セキュリティ・パフォーマンス上の注意点

- **サービスロールキーの管理**: `SUPABASE_SERVICE_ROLE_KEY` は機密情報であり、サーバーサイドでのみ使用されるべきです。環境変数として安全に管理してください。
- **RST (Row Security Policies)**: Supabase の RLS を適切に設定し、認証されたユーザーのみが関連するデータを参照・操作できるようにすることが重要です。特に `member_invitations` テーブルへのアクセスには注意が必要です。
- **APIアクションのバリデーション**: `acceptMemberInvite` アクション内では、トークンの妥当性、招待の有効性、ユーザーの権限などを再度サーバーサイドで厳密にバリデーションすることが不可欠です。
- **パフォーマンス**: 招待の有効性チェックや、ユーザーが既にチームに参加しているかの確認には複数のSupabaseクエリが発生します。これらのクエリがパフォーマンスに影響を与えないよう、インデックスの最適化や、必要に応じてクエリの集約を検討してください。
- **クライアントサイド vs. サーバーサイド**:
    - `createClient()` はクライアントコンポーネントまたはサーバーコンポーネントで認証済みユーザーのセッション情報を取得するために使用されます。
    - `createAdminClient()` は認証なしでバックエンド操作を行うために、サーバーサイドでのみ使用されます。
- **リダイレクト**: 認証失敗時や処理完了後のリダイレクトは、ユーザー体験を損なわないよう適切に実装してください。エラー発生時には、ユーザーに原因を理解させるためのメッセージと共にリダイレクトすることが望ましいです。
```