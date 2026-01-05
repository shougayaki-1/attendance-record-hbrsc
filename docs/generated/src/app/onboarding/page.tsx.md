```markdown
---
source_hash: 81bf298886cafea55f7e5958bdee85b8
---

# src/app/onboarding/page.tsx の解説

## 1. 概要
このページは、新規ユーザーがチームへの参加またはチーム作成を行うためのオンボーディングプロセスを提供します。招待されたチームへの参加、または新しいチームの作成をシームレスに行えるように設計されています。

## 2. 設計意図と役割
`onboarding/page.tsx` は、アプリケーションへの初期参加フローを担うクライアントコンポーネントです。Next.js App Router の `page.tsx` として機能し、URLパラメータに基づいてユーザーがチームに参加するか、新しいチームを作成するかを決定します。

-   **クライアントコンポーネント**: "use client" ディレクティブにより、ブラウザ上でのインタラクティブな操作（状態管理、イベントハンドリング、ルーティング）を可能にしています。
-   **状態管理**: `useState` を使用して、UIのモード（作成 or 参加）、招待リスト、ローディング状態などを管理します。
-   **ルーティング**: `useRouter` と `useSearchParams` を利用して、URLパラメータの取得とナビゲーションを行います。
-   **非同期処理**: `useEffect` を使用して、コンポーネントのマウント時にユーザーの招待情報を非同期に取得します。
-   **UIコンポーネント**: `CreateTeamWizard`、`JoinTeamForm` といった子コンポーネントや、Lucide-React アイコン、Shadcn/ui の Button コンポーネントなどを組み合わせて、リッチなUIを構築しています。
-   **Suspense**: `useSearchParams` を利用する `OnboardingContent` を `Suspense` でラップすることで、サーバーサイドレンダリング（SSR）の遅延やクライアントサイドでの初期レンダリング中にローディング状態を表示し、UXを向上させています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: OnboardingPage] --> B(Suspense Wrapper)
    B --> C{OnboardingContent}
    C --> D{Check URL Params: 'mode', 'code', 'pin'}
    D --> E{Initialize Mode State}
    E --> F(Fetch User Invitations via getMyInvitations)
    F --> G{Invitations Loaded?}
    G -- Yes --> H(Display Invitations / JoinForm / CreateButton)
    G -- No --> I(Display JoinForm / CreateButton)
    H --> J{User Clicks 'Accept'}
    J --> K(Call acceptMemberInvite)
    K --> L{Invite Accepted?}
    L -- Success --> M(Update Invitations, Navigate if necessary)
    L -- Failure --> N(Show Error Toast)
    H --> O{User Clicks 'Create Team'}
    O --> P(Set Mode to 'create')
    P --> Q(Render CreateTeamWizard)
    I --> R{User Clicks 'Join Team' / Default}
    R --> S(Render JoinTeamForm)
    S --> T{User Clicks 'Create Team'}
    T --> U(Set Mode to 'create')
    U --> V(Render CreateTeamWizard)
    Q --> W[End Flow]
    V --> W[End Flow]
```

## 4. 主要な関数・コンポーネント

-   **`OnboardingContent`**:
    -   **役割**: オンボーディングページの主要なロジックとUIレンダリングを担当するクライアントコンポーネント。URLパラメータを解析し、表示モード（チーム作成 or 参加）を決定し、招待リストやフォームを表示する。
    -   **入出力**: URLパラメータ (`mode`, `code`, `pin`) を入力とし、UI要素（招待リスト、`CreateTeamWizard`、`JoinTeamForm`）を出力とする。内部状態 (`mode`, `invitations`, `loadingInvites`, `processingId`) を管理する。

-   **`useState`**:
    -   `mode`: 現在のオンボーディングモード ("create" または "join") を保持します。初期値はURLパラメータ `modeParam` に基づきます。
    -   `invitations`: ユーザーに届いているチーム招待のリストを保持します。
    -   `loadingInvites`: 招待リストの取得中かどうかを示すブール値。
    -   `processingId`: 現在招待処理中の招待のID。複数同時処理を防ぐために使用されます。

-   **`useEffect`**:
    -   **役割**: コンポーネントのマウント時に `getMyInvitations` アクションを呼び出し、ユーザーの招待リストを取得して `invitations` ステートを更新します。
    -   **入出力**: 非同期で招待データを取得し、`invitations` ステートにセットします。

-   **`handleAccept`**:
    -   **役割**: チーム招待を受け入れる処理を行います。`acceptMemberInvite` アクションを呼び出し、成功または失敗のトースト通知を表示します。
    -   **入出力**: 招待の `token` と `id` を引数に取ります。成功時には招待リストを更新し、必要であればホーム画面にリダイレクトします。

-   **`InvitationList`**:
    -   **役割**: ユーザーに届いている招待リストをレンダリングする内部コンポーネント。招待がない場合やローディング中は何も表示しません。
    -   **入出力**: `invitations` ステートと `processingId` ステートに基づき、招待カードのリスト、または何も表示しないことを決定します。

-   **`Button` (Shadcn/ui)**:
    -   **役割**: ユーザーインターフェース上のボタン要素を提供します。チーム参加、作成への切り替え、招待受け入れなどのインタラクションに使用されます。

-   **`useRouter` (Next/Navigation)**:
    -   **役割**: クライアントサイドでのプログラムによるナビゲーション（例: `/` へのリダイレクト）を可能にします。

-   **`useSearchParams` (Next/Navigation)**:
    -   **役割**: 現在のURLのクエリパラメータ（`mode`, `code`, `pin`）を取得するために使用されます。

-   **`Suspense`**:
    -   **役割**: `useSearchParams` を使用する `OnboardingContent` をラップし、初期ロード中にローディングスピナーを表示します。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    -   `invitations`: ユーザーへのチーム招待情報（`token`, `id`, `teams.name`, `role`など）。
    -   `teams`: チーム情報。招待リスト表示のために `invitations` テーブルから関連付けられます。

-   **インポートしている主要ライブラリ**:
    -   `react`: Reactのコア機能（`useState`, `useEffect`, `Suspense`）。
    -   `lucide-react`: アイコンライブラリ (`Mail`, `CheckCircle2`, `Loader2`, `ArrowLeft`)。
    -   `@/components/ui/button`: Shadcn/ui の Button コンポーネント。
    -   `./create-team-wizard`: チーム作成ウィザードコンポーネント。
    -   `./join-team-form`: チーム参加フォームコンポーネント。
    -   `@/actions/user-actions`: ユーザー関連のサーバーアクション（`getMyInvitations`）。
    -   `@/actions/member-invite-actions`: メンバー招待関連のサーバーアクション（`acceptMemberInvite`）。
    -   `sonner`: トースト通知ライブラリ。
    -   `next/navigation`: Next.js のナビゲーション関連フック (`useRouter`, `useSearchParams`)。

-   **依存している環境変数**:
    -   直接的な環境変数の使用はこのファイル内には見られませんが、`@/actions/*` でインポートされているサーバーアクション内でSupabaseクライアントなどを介して間接的に利用されている可能性があります（例: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`）。

## 6. セキュリティ・パフォーマンス上の注意点

-   **認証・認可**: 招待の受け入れやチーム参加においては、バックエンド（サーバーアクション）で適切な認証と認可が行われていることが前提となります。クライアントサイドではUIの制御のみ行い、機密性の高い処理はサーバーサイドで行うべきです。
-   **入力バリデーション**: `CreateTeamWizard` や `JoinTeamForm` コンポーネント内で、ユーザーからの入力に対するクライアントサイドおよびサーバーサイドでのバリデーションが必須です。これにより、不正なデータがシステムに流入するのを防ぎます。
-   **APIレート制限**: 招待の受け入れ処理（`acceptMemberInvite`）は、短時間に複数回実行される可能性があるため、サーバーサイドで適切なレート制限を設けることを検討してください。
-   **ローディング状態の表示**: 招待リストの取得や招待の受け入れ処理中は、`Loader2` コンポーネントでローディング状態を明確に表示しており、ユーザーエクスペリエンスを損なわないように配慮されています。`Suspense` の活用もパフォーマンス向上の観点から重要です。
-   **URLパラメータのサニタイズ**: `useSearchParams` で取得した `codeParam` や `pinParam` は、`JoinTeamForm` に渡される前に、予期せぬ動作を防ぐためにサニタイズ（無害化）することが推奨されます。
-   **SEO**: このページは "use client" であり、ユーザー固有の情報（招待リストなど）を表示するため、SEOの観点からは検索エンジンのクローラーにとって初期コンテンツが限定的になる可能性があります。必要に応じて、静的生成（SSG）やサーバーサイドレンダリング（SSR）の適用範囲を再検討するか、メタタグの動的設定などを検討してください。
```