```markdown
---
source_hash: 6e54381bd0451a5bd062df5e46ac0984
---

# sidebar-content.tsx の解説

## 1. 概要
このコンポーネントは、アプリケーションのサイドバー部分をレンダリングします。ユーザーのナビゲーション、アカウント情報、チーム管理へのアクセスを提供し、アプリケーションの主要な機能への入り口となります。

## 2. 設計意図と役割
`sidebar-content.tsx` は、Next.jsアプリケーションにおけるクライアントサイドのUIコンポーネントとして、ユーザーエクスペリエンスの中核を担います。
- **ナビゲーションハブ**: アプリケーション内の主要なセクション（ホーム、カレンダー、お知らせ、アカウント設定など）へのリンクを提供します。
- **動的な表示**: ユーザーの権限（管理者、マネージャーなど）や、参加しているチームに応じて表示内容を変化させます。
- **インタラクティブ性**: メニューの開閉や、チームリストの表示/非表示など、ユーザー操作に応じたUIの動的な変更を実装しています。
- **UIライブラリ活用**: `shadcn/ui` の `Button`、`Badge`、`Avatar` などのコンポーネントと、Tailwind CSSのユーティリティクラス (`cn`) を活用し、一貫性のあるモダンなUIを実現しています。
- **Next.js Router Integration**: `usePathname` フックを利用して現在のパスを取得し、アクティブなナビゲーションアイテムをハイライト表示します。
- **認証連携**: ログアウト機能 (`signOut` アクション) を統合し、認証フローをサポートします。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[SidebarContent Component] --> B{User Permissions};
    B --> C{Can Create Event/Info?};
    C -- Yes --> D[GlobalCreateEventDialog, GlobalCreateInfoDialog];
    C -- No --> D;

    A --> E[Nav Menu State];
    E -- isMenuOpen --> F[Menu Items];
    F --> G[NavItem: Home, Calendar, Information, Profile];
    B -- isFamily --> H[NavItem: Family Settings];
    F --> I[PushNotificationManager];

    A --> J[Teams Menu State];
    J -- isTeamsOpen --> K[Teams List];
    L[Teams Data] --> K;
    K --> M[Team Item: Avatar, Name, Link];
    K --> N[NavItem: Create Team];

    A --> O[User Info Section];
    O --> P[Avatar, User Name, Role];
    O --> Q[Logout Button];

    subgraph Navigation
        G
        H
        I
    end

    subgraph Team Management
        M
        N
    end

    subgraph User Actions
        Q
    end
```

## 4. 主要な関数・コンポーネント

-   **`SidebarContent`**:
    *   **役割**: アプリケーションのサイドバー全体をレンダリングするメインコンポーネント。
    *   **Props**:
        *   `email: string`: ユーザーのメールアドレス。
        *   `permissions: UserPermissions`: ユーザーの権限情報（例: `isAdmin`, `isFamily`, `isManager`）。
        *   `unreadCount?: number`: 未読の通知数（オプション）。
        *   `teams?: Pick<Team, 'id' | 'name' | 'logo_url'>[]`: 参加チームのリスト（ID、名前、ロゴURL）。
        *   `globalData: GlobalData`: アプリケーション全体で共有されるグローバルデータ（ユーザー名、アバターURL、チームロールマップなど）。
        *   `onNavClick?: () => void`: ナビゲーションリンククリック時に実行されるコールバック関数（オプション）。
    *   **State**:
        *   `isMenuOpen: boolean`: メインメニュー（ホーム、カレンダーなど）が開いているかどうかの状態。
        *   `isTeamsOpen: boolean`: 参加チームリストが開いているかどうかの状態。
    *   **内部ロジック**:
        *   `pathname`: `usePathname`で現在のURLパスを取得。
        *   `isActive`: 指定されたパスが現在のパスと一致するか、またはそのパスで開始されるかを判定するヘルパー関数。
        *   `manageableTeams`: `globalData.userRolesMap` を参照し、現在のユーザーが管理権限を持つチームをフィルタリング。
        *   `canCreate`: `manageableTeams` が存在するかどうかで、イベント/情報作成ボタンの表示を制御。
        *   セクションごとの表示ロジック（グローバル作成、メインメニュー、チームリスト、ユーザー情報）。

-   **`NavItem`**:
    *   **役割**: サイドバー内の個々のナビゲーションアイテム（ボタン形式）をレンダリングするヘルパーコンポーネント。
    *   **Props**:
        *   `href: string`: リンク先のURL。
        *   `icon: any`: 表示するLucide Iconコンポーネント。
        *   `label: string`: アイテムの表示ラベル。
        *   `badgeCount?: number`: バッジとして表示する数値（例: 通知数）。
        *   `isActive: boolean`: 現在アクティブなナビゲーションアイテムかどうか。
        *   `onClick?: () => void`: クリック時に実行されるコールバック関数。
    *   **内部ロジック**:
        *   `Button` コンポーネントをベースに、リンク (`Link`) とアイコン、ラベル、バッジを組み合わせます。
        *   `cn` を使用して、アクティブ状態に応じてスタイル（背景色、テキスト色）を動的に変更します。
        *   バッジの表示は `badgeCount > 0` かつ `undefined` でない場合にのみ行い、99以上の場合は '99+' と表示します。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**: (直接的なクエリはコード内に見られませんが、`GlobalData` や `Team` 型から推測されます)
    *   `teams`: チーム情報 (`id`, `name`, `logo_url` など)。
    *   `user_roles`: チームとユーザーのロールマッピング (`team_id`, `user_id`, `role` など)。
    *   `users`: ユーザー情報 (`email`, `name`, `avatar_url` など)。

-   **インポートしている主要ライブラリ**:
    *   `react`: `useState`
    *   `next/link`: SPAナビゲーション
    *   `next/navigation`: `usePathname`
    *   `lucide-react`: アイコンコンポーネント (`LayoutDashboard`, `Calendar`, `Bell`, `Settings`, `LogOut`, `PlusCircle`, `Shield`, `User`, `ChevronDown`, `ChevronRight`)
    *   `@/lib/utils`: `cn` (conditional class merging utility)
    *   `@/components/ui/*`: `shadcn/ui` のUIコンポーネント (`Button`, `Badge`, `Avatar`)
    *   `@/components/optimized-avatar`: カスタムアバターコンポーネント。
    *   `@/actions/auth-actions`: `signOut` (サーバーアクション)
    *   `@/components/*`: `GlobalCreateEventDialog`, `GlobalCreateInfoDialog`, `PushNotificationManager`
    *   `@/types/app`: `GlobalData`, `UserPermissions`, `Team` (型定義)

-   **依存している環境変数**: (コード内では直接参照されていませんが、`signOut` サーバーアクションなどが内部で参照する可能性があります。)

## 6. セキュリティ・パフォーマンス上の注意点

-   **認証・認可**:
    *   `signOut` サーバーアクションは、サーバーサイドでセッションを無効化するため、クライアントサイドでのUI操作だけでなく、セキュアなログアウト処理が期待できます。
    *   `permissions` props に基づいて機能（例: 家族設定）の表示/非表示を制御していますが、重要な認可チェックは必ずサーバーサイドでも行う必要があります。
    *   `manageableTeams` のフィルタリングロジックは、`globalData.userRolesMap` の整合性に依存します。

-   **パフォーマンス**:
    *   `OptimizedAvatar` コンポーネントの使用は、画像最適化によるパフォーマンス向上を意図していると考えられます。`size` prop や強制クラス (`!w-8 !h-8`) は、アバターのレンダリングサイズを一定に保ち、レイアウトシフトを防ぐのに役立ちます。
    *   `usePathname` はクライアントサイドで実行されるため、ナビゲーション時のパフォーマンスに影響を与える可能性があります。
    *   `animate-in slide-in-from-top-1 duration-200` のようなアニメーションは、UIの応答性を損なわないよう、過度な使用は避けるべきです。
    *   `cn` によるクラス結合は、Tailwind CSSのJITモードと組み合わせることで効率的にCSSを生成します。

-   **その他**:
    *   `unreadCount` のようなリアルタイムデータは、WebSocketなどの技術で更新されることを想定している場合があります。
    *   `GlobalCreateEventDialog` や `GlobalCreateInfoDialog` は、モーダル表示などのUIパターンを実装していると考えられ、これらのコンポーネント自体のパフォーマンスも考慮が必要です。
```