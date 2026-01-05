```markdown
---
source_hash: 3b51e413a466bc8c6249146464b2d0e0
---

# profile/page.tsx の解説

## 1. 概要
このページは、ユーザーが自身のプロフィール情報、セキュリティ設定、カレンダー同期設定などを管理するためのアカウント設定画面です。
ユーザーはここで表示名、アバター、メールアドレス、パスワードの変更、カレンダー購読URLの管理、プッシュ通知設定、そしてログアウトが可能です。

## 2. 設計意図と役割
ユーザーがアプリケーション内で自身の情報を管理し、パーソナライズされた体験を享受できるようにするために、このコンポーネントは存在します。
Next.js App Router を使用し、クライアントサイドレンダリング (`"use client"`) で実装されています。
UIコンポーネントには Shadcn UI を、認証・データ管理には Supabase を利用しています。
状態管理には React の `useState` と `useEffect` を、ルーティングには `next/navigation` を使用しています。
非同期処理やサーバーアクションとの連携を考慮した設計となっています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ProfilePage Component] --> B{useEffect: Fetch Profile};
    B --> C[Check Session];
    C -- No Session --> D[Redirect to /login];
    C -- Has Session --> E[Get User Info];
    E --> F[Determine Login Method & Linked Providers];
    F --> G[Fetch Profile Data from Supabase];
    G --> H[Update State (email, name, avatarUrl, calendarToken, etc.)];
    H --> I[Render UI];

    I -- User Updates Profile --> J[handleUpdateProfile];
    J --> K[Call updateProfile Server Action];
    K --> L[Update State & Show Toast];

    I -- User Updates Security --> M[handleUpdateSecurity];
    M --> N{Check if Email/Password Changed};
    N -- Email Changed --> O[Call updateEmail Server Action];
    N -- Password Changed --> P[Call updatePassword Server Action];
    O & P --> Q[Update State & Show Toast];

    I -- User Regenerates Calendar Token --> R[handleRegenerateToken];
    R --> S[Call regenerateCalendarToken Server Action];
    S --> T[Update State & Show Toast];

    I -- User Copies Calendar URL --> U[handleCopyCalendarUrl];
    U --> V[Copy to Clipboard & Show Toast];

    I -- User Logs Out --> W[supabase.auth.signOut];
    W --> X[Redirect to /login];
```

## 4. 主要な関数・コンポーネント
- **`ProfilePage`**: メインのReactコンポーネント。アカウント設定画面全体をレンダリングする。
    - **`useEffect(() => { fetchProfile(); }, [])`**: コンポーネントマウント時にユーザープロファイル情報を取得する。
    - **`fetchProfile()`**:
        - Supabaseからセッション情報を取得。セッションがない場合はログインページにリダイレクト。
        - ユーザーのログイン方法（Email/Password, OAuth Provider）を判定。
        - 連携済みの認証プロバイダ一覧を取得。
        - Supabaseの`profiles`テーブルからユーザーのプロフィール情報（名前、アバターURL、カレンダーAPIトークン）を取得し、stateを更新。
        - 取得中に`loading` stateをtrueにする。
    - **`handleCopyCalendarUrl()`**:
        - 現在のカレンダーAPIトークンから購読用URLを生成し、クリップボードにコピーする。
        - トークンがない場合はエラーを通知。
        - コピー成功時に`isCopied` stateを更新し、トースト通知を表示。
    - **`handleRegenerateToken()`**:
        - ユーザーに確認を求め、カレンダーAPIトークンを再発行する。
        - `regenerateCalendarToken`サーバーアクションを呼び出す。
        - トークンが正常に再発行されたらstateを更新し、トースト通知を表示。
        - エラー発生時もトースト通知を表示。
    - **`handleUpdateProfile()`**:
        - プロフィール情報（表示名、アバターURL）の保存処理。
        - `updateProfile`サーバーアクションを呼び出す。
        - エラー発生時は`profileErrors` stateを更新し、エラーメッセージをトーストで表示。
        - 成功時には「プロフィールを保存しました」と通知。
        - 保存中は`saving` stateをtrueにする。
    - **`handleUpdateSecurity()`**:
        - メールアドレスとパスワードの更新処理。
        - 新しいメールアドレスが入力されていれば`updateEmail`サーバーアクションを呼び出す。
        - 新しいパスワードが入力されていれば`updatePassword`サーバーアクションを呼び出す。
        - 各アクションでエラーが発生した場合、`securityErrors` stateを更新し、エラーメッセージをトーストで表示。
        - 全て成功した場合、入力フィールドをクリアする。
        - 更新中は`isSecSaving` stateをtrueにする。
    - **`canChangeSecurity`**: ユーザーがパスワード設定機能を利用できるかどうかの判定フラグ。
        - `hasPasswordCapability`: 連携済みプロバイダに`email`が含まれるか。
        - `!isOAuthLogin`: OAuthログインではないか。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `profiles`: ユーザーの追加プロフィール情報（name, avatar_url, calendar_token）を格納。
- **インポートしている主要ライブラリ・コンポーネント**:
    - `react`: `useEffect`, `useState`
    - `next/navigation`: `useRouter`
    - `@supabase/supabase-js`: `createClient`
    - `shadcn/ui`: `Button`, `Input`, `Label`, `Card`, `CardContent`, `CardDescription`, `CardHeader`, `CardTitle`, `CardFooter`, `Separator`, `Alert`, `AlertDescription`, `AlertTitle`
    - `lucide-react`: アイコンコンポーネント (`User`, `LogOut`, `ArrowLeft` など)
    - `sonner`: トースト通知 (`toast`)
    - `@/lib/utils`: `cn` (classnames結合ユーティリティ)
    - `@/components/ui/*`: UIコンポーネント群 (`ImageUpload`, `FormError`, `LoadingScreen`, `PushNotificationManager`)
    - `@/actions/auth-actions`: `updateEmail`, `updatePassword`, `updateProfile` (サーバーアクション)
    - `@/actions/user-actions`: `regenerateCalendarToken` (サーバーアクション)
- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabaseクライアント初期化用)
    - `WINDOW_LOCATION_ORIGIN` (カレンダーURL生成用 - `window.location.origin` で代替)

## 6. セキュリティ・パフォーマンス上の注意点
- **認証**: Supabase Auth を利用しており、セッション管理はクライアントサイドで行われる。セッションの検証はサーバーサイド（サーバーアクション）で行われる。
- **入力バリデーション**: サーバーアクション (`updateEmail`, `updatePassword`, `updateProfile`) 内で、入力値のバリデーション（メールフォーマット、パスワード長など）が実施される。クライアントサイドでも一部UI上のフィードバック（エラー表示）を行っている。
- **情報漏洩**: Supabaseから取得したセッション情報やユーザー情報は、クライアントサイドに展開される。機密性の高い情報はサーバーサイドでのみ扱うなどの考慮が必要。
- **レートリミテーション**: サーバーアクション (`updateEmail`, `updatePassword`など) では、過度なリクエストによる不正利用を防ぐため、適切なレートリミテーションの実装を検討すべき。
- **セキュアなURL生成**: カレンダー購読URLは `calendarToken` に依存するため、`calendarToken` の生成・管理は安全に行う必要がある。サーバーアクションで生成・保存し、漏洩しないように注意する。
- **パフォーマンス**:
    - `useEffect` でのデータ取得は、コンポーネントマウント時に一度のみ行われる。
    - `ImageUpload` コンポーネントは、アップロード処理のパフォーマンスに影響を与える可能性があるため、最適化（圧縮、遅延ロードなど）を検討する。
    - 状態更新（`useState`）による再レンダリングは、必要最小限に抑えられている。
    - UIコンポーネントの遅延ロード（`next/dynamic`）は、このページでは直接適用されていないが、コンポーネント数が多い場合は検討の余地がある。
```