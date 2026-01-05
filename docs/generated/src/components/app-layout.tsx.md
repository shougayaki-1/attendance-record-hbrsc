```markdown
---
source_hash: bbb581a787d90d6c7c4a0adc26060f9a
---

# src/components/app-layout.tsx の解説

## 1. 概要
このコンポーネントは、アプリケーションの共通レイアウトを提供します。ヘッダー、サイドバー、モバイルナビゲーション、およびコンテンツエリアを配置し、ユーザー情報や通知数を表示します。

## 2. 設計意図と役割
`AppLayout` コンポーネントは、アプリケーション全体の統一されたUI/UXを提供する役割を担います。
*   **共通UIの集約**: アプリケーション全体で共通して表示されるナビゲーション要素（サイドバー、ヘッダー、モバイルナビ）をここに集約することで、各ページでの実装コストを削減し、保守性を向上させます。
*   **データ取得の集約**: レイアウトに必要なデータ（ユーザー情報、未読数、グローバルデータ、権限など）を `getLayoutData` 関数で一元的に取得し、各子コンポーネントにpropsとして渡すことで、データ取得ロジックの重複を防ぎます。
*   **レスポンシブ対応**: デスクトップとモバイルで異なるレイアウト（サイドバーの表示/非表示など）を切り替えるための基盤を提供します。
*   **技術スタック**:
    *   **React**: UIコンポーネントベースの開発フレームワークとして使用。
    *   **Next.js (Implied)**: `async/await` を使用したサーバーコンポーネントとしての機能はNext.jsのApp Routerなどの環境を想定しています。`@/lib/fetchers` のパスからもNext.jsのalias設定が推測されます。
    *   **Tailwind CSS**: クラス名によるユーティリティファーストなスタイリングで、迅速なUI構築と一貫したデザインを実現します。
    *   **TypeScript**: 静的型付けにより、コードの堅牢性と保守性を高めます。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[AppLayout Component] --> B{getLayoutData()};
    B --> C{Data Fetching};
    C --> D{Data Validation: !data};
    D -- True --> E[Render Children Only];
    D -- False --> F[Extract Data: user, unreadCount, globalData, permissions];
    F --> G{Filter Manageable Teams};
    G --> H[Render Layout Structure];
    H --> I[Desktop Sidebar (Hidden on Mobile)];
    H --> J[Main Content Area];
    H --> K[Mobile Header];
    H --> L[Mobile Navigation];
    H --> M{isManager Permission?};
    M -- True --> N[Mobile Create FAB];
    M -- False --> O[Skip FAB];
    H --> P[RealtimeTracker];

    I --> SidebarContent;
    J --> ChildrenComponent;
    K --> MobileHeaderComponent;
    L --> MobileNavComponent;
    N --> MobileCreateFabComponent;
    P --> RealtimeTrackerComponent;

    SidebarContent -- Props --> UserInfo;
    SidebarContent -- Props --> Permissions;
    SidebarContent -- Props --> UnreadCount;
    SidebarContent -- Props --> Teams;
    SidebarContent -- Props --> GlobalData;

    MobileHeaderComponent -- Props --> UserInfo;
    MobileHeaderComponent -- Props --> Permissions;
    MobileHeaderComponent -- Props --> UnreadCount;
    MobileHeaderComponent -- Props --> Teams;
    MobileHeaderComponent -- Props --> GlobalData;

    MobileNavComponent -- Props --> UserInfo;
    MobileNavComponent -- Props --> Permissions;
    MobileNavComponent -- Props --> UnreadCount;
    MobileNavComponent -- Props --> Teams;
    MobileNavComponent -- Props --> GlobalData;

    MobileCreateFabComponent -- Props --> ManageableTeams;
```

## 4. 主要な関数・コンポーネント
*   **`AppLayout({ children }: { children: React.ReactNode })`**:
    *   **役割**: アプリケーションのメインレイアウトを定義し、子コンポーネントと共通UI要素（サイドバー、ヘッダー、ナビゲーション）をレンダリングする。サーバーコンポーネントとして動作し、`getLayoutData` でデータを取得する。
    *   **入力**: `children`: レンダリングされるページコンポーネント。
    *   **出力**: レイアウト済みのReact要素。

*   **`getLayoutData()`**:
    *   **役割**: レイアウト表示に必要なユーザー情報、未読通知数、グローバルデータ（チーム情報、ユーザーロール）、および権限情報を非同期に取得する。
    *   **依存**: `@/lib/fetchers` モジュール内の実装に依存。Supabaseなどのバックエンドからのデータ取得を想定。
    *   **出力**: `LayoutData` 型のオブジェクト（`user`, `unreadCount`, `globalData`, `permissions` を含む）、または `null`。

*   **`SidebarContent`**:
    *   **役割**: 左側に表示されるナビゲーションサイドバーのコンテンツをレンダリングする。
    *   **入力**: `email`, `permissions`, `unreadCount`, `teams`, `globalData`。

*   **`MobileNav`**:
    *   **役割**: モバイルデバイス用のボトムナビゲーションバーをレンダリングする。
    *   **入力**: `email`, `permissions`, `unreadCount`, `teams`, `globalData`。

*   **`MobileHeader`**:
    *   **役割**: モバイルデバイス用のヘッダー部分をレンダリングする。
    *   **入力**: `email`, `permissions`, `unreadCount`, `teams`, `globalData`。

*   **`MobileCreateFab`**:
    *   **役割**: モバイルデバイスで、特定の権限（`isManager`）を持つユーザー向けに、新しいアイテムを作成するためのフローティングアクションボタン（FAB）をレンダリングする。
    *   **入力**: `teams` (管理可能なチームのリスト)。

*   **`RealtimeTracker`**:
    *   **役割**: リアルタイム機能（例: WebSocket接続、データ更新監視）を実装するコンポーネント。

## 5. データモデル・依存関係
*   **利用しているSupabaseテーブル (推測)**:
    *   `users`: ユーザー情報（`email` など）を取得するため。
    *   `teams`: グローバルデータの一部としてチーム情報を取得するため。
    *   `user_roles`: ユーザーとチームの関連付け、およびロール情報を取得するため。
    *   `notifications`: 未読通知数を取得するため。
    *   その他、`permissions` の取得に関連するテーブル。

*   **インポートしている主要ライブラリ・モジュール**:
    *   `./sidebar-content`: サイドバーコンポーネント。
    *   `./mobile-nav`: モバイルナビゲーションコンポーネント。
    *   `./mobile-create-fab`: モバイル作成FABコンポーネント。
    *   `./realtime-tracker`: リアルタイムトラッカーコンポーネント。
    *   `./mobile-header`: モバイルヘッダーコンポーネント。
    *   `@/lib/fetchers`: バックエンドからデータを取得するユーティリティ関数（`getLayoutData` を含む）。Next.jsのalias設定が使用されていると推測されます。
    *   `React`: UI構築のためのコアライブラリ。

*   **依存している環境変数**:
    *   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` など、`@/lib/fetchers` がSupabaseに接続するために必要とする環境変数。

## 6. セキュリティ・パフォーマンス上の注意点
*   **データ取得の最適化**: `getLayoutData` で取得するデータは、レイアウト全体で必要とされる最小限の情報に絞るべきです。過剰なデータ取得はパフォーマンス低下の原因となります。
*   **認証・認可**: `permissions` オブジェクトは、バックエンドで適切に検証された権限情報のみを含むようにしてください。クライアントサイドでのみ権限を判断する実装は避けるべきです。
*   **RLS (Row Level Security)**: Supabaseを使用している場合、`getLayoutData` で実行されるクエリにはSupabaseのRLSが適用されていることを確認してください。これにより、ユーザーがアクセス権限のないデータにアクセスすることを防ぎます。
*   **キャッシュ戦略**: `getLayoutData` がサーバーコンポーネント内で実行される場合、Next.jsのデータキャッシュ戦略（`fetch` APIのオプションなど）を適切に利用して、不要な再取得を防ぎ、パフォーマンスを向上させることができます。
*   **`MobileCreateFab` のprops削減**: ソースコード中のコメント `// ★修正: propsを削減` は、`MobileCreateFab` コンポーネントに渡されるpropsを必要最小限にしたことを示唆しています。これは、コンポーネントの依存関係を減らし、再利用性や保守性を高めるための良いプラクティスです。