```markdown
---
source_hash: 1ed52d64886a86dc3277e6412d33bade
---

# signup-prompt-banner.tsx の解説

## 1. 概要
このコンポーネントは、未ログインのユーザーに対して、家族との予定共有機能への参加を促すバナーを表示します。ユーザーがdismiss（閉じる）操作を行うと、一定期間表示されなくなります。

## 2. 設計意図と役割
未ログインユーザーのコンバージョン率向上を目的としています。特に、招待リンク（URLパラメータに`token`が含まれる場合）経由でアクセスしたユーザーに対しては、スムーズな連携フローへと誘導するための設計がなされています。Next.js App Router環境下で、クライアントサイドでの状態管理とUI表示を行っています。Supabaseの認証状態をチェックし、表示/非表示を制御することで、ユーザー体験を損なわずに機能への導線を設けています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Component Mount] --> B{isMounted ?};
    B -- No --> C[Return null];
    B -- Yes --> D{localStorage.getItem('signup-prompt-dismissed')};
    D -- dismissed --> E[isVisible = false];
    D -- not dismissed --> F[Check Supabase Session];
    F -- Session exists --> E;
    F -- No Session --> G[setTimeout(() => setIsVisible(true), 1500)];
    G --> H[Banner Visible];
    E --> I[Banner Hidden];
    H --> J[User Clicks Dismiss Button];
    J --> K[handleDismiss()];
    K --> E;
    K --> L[localStorage.setItem('signup-prompt-dismissed', 'true')];
    H --> M[User Clicks Login Button];
    M --> N{token exists?};
    N -- Yes --> O[Navigate to /login?next=/onboarding/link-from-public?token=...];
    N -- No --> P[Navigate to /login];
```

## 4. 主要な関数・コンポーネント
- **`SignupPromptBanner()`**:
    - **役割**: 未ログインユーザーへのサインアップ促進バナーの表示・非表示・インタラクションを管理するReactコンポーネント。
    - **入出力**:
        - **Props**: なし
        - **State**:
            - `isVisible`: バナーが表示されているかどうかの状態 (boolean)
            - `isMounted`: コンポーネントがマウントされたかどうかの状態 (boolean)
        - **Return Value**: バナーUI (JSX) または null (マウント前)

- **`useEffect` (componentDidMount & state check)**:
    - **役割**: コンポーネントマウント時に`isMounted`フラグを`true`にし、ローカルストレージのdismiss状態とSupabaseのセッション状態を確認してバナーの初期表示状態を決定する。
    - **依存**: `supabase` (Supabaseクライアントインスタンス)

- **`checkLogin()` (async function)**:
    - **役割**: ローカルストレージにdismissフラグがない場合、Supabaseのセッションを取得し、セッションがない場合にのみ1.5秒後にバナーを表示する。
    - **依存**: `supabase.auth.getSession()`

- **`handleDismiss()`**:
    - **役割**: dismissボタンがクリックされた際に、バナーを非表示にし、ローカルストレージにdismissフラグを設定する。
    - **副作用**: `isVisible` stateの更新、`localStorage`への書き込み。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: 該当なし (Supabase Auth APIを利用)
- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useEffect`
    - `next/navigation`: `useParams` (URLパラメータ取得用)
    - `@supabase/supabase-js`: `createClient` (Supabaseクライアント)
    - `@/components/ui/button`: `Button` (UIコンポーネント)
    - `lucide-react`: `X`, `Users`, `ArrowRight` (アイコン)
    - `next/link`: `Link` (ページ遷移用)
    - `@/lib/utils`: `cn` (className結合ユーティリティ)
- **依存している環境変数**: なし

## 6. セキュリティ・パフォーマンス上の注意点
- **パーミッション**: `localStorage`への書き込みはクライアントサイドで行われ、認証情報のような機密情報ではないため、セキュリティリスクは低いと考えられます。
- **パフォーマンス**:
    - バナーの表示/非表示はCSSトランジションで行われており、パフォーマンスへの影響は最小限です。
    - `checkLogin`処理はSupabaseのセッション取得に非同期で依存しますが、バナー表示は最大1.5秒の遅延があるため、UIブロッキングは発生しにくい設計です。
    - `useParams`によるURLパラメータの取得は、ルーティングによって発生します。
    - `localStorage`へのアクセスは同期処理ですが、一般的にパフォーマンスへの影響は軽微です。
    - **注意点**: `localStorage`に保存される`signup-prompt-dismissed`フラグは、ブラウザごとに独立しています。ユーザーが異なるブラウザやデバイスを使用する場合、再度バナーが表示される可能性があります。永続的な表示制御が必要な場合は、サーバーサイドでのセッション管理やCookieの利用を検討する必要があります。
```