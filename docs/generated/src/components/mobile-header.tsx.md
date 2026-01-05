```markdown
---
source_hash: d22d6133f7ed94374defa7b11a7dda1e
---

# mobile-header.tsx の解説

## 1. 概要
このコンポーネントは、モバイルデバイスでのみ表示されるヘッダー部分を担います。アプリケーションのタイトルと、ページを更新するためのリフレッシュボタンを提供します。

## 2. 設計意図と役割
`mobile-header.tsx` は、レスポンシブデザインの一部として、特に小画面デバイスでのユーザーインターフェース（UI）体験を向上させるために設計されました。ナビゲーションバーの役割を果たしつつ、モバイル環境に最適化されたシンプルな表示を提供します。
Next.js の App Router を利用しており、`"use client"` ディレクティブによりクライアントサイドコンポーネントとして動作します。`next/navigation` の `useRouter` フックは、ページリフレッシュ機能を実現するために使用されています。UI コンポーネントには Shadcn/ui の `Button` コンポーネントが採用され、デザインの一貫性とアクセシビリティが考慮されています。`lucide-react` のアイコンは、視覚的なフィードバックを提供します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[MobileHeader Component] --> B{Props: email, permissions, unreadCount, teams, globalData};
    B --> C[useState: isRefreshing];
    A --> D[useRouter: router];
    A --> E[handleRefresh Function];
    E --> F[setIsRefreshing(true)];
    E --> G[router.refresh()];
    E --> H[setTimeout: setIsRefreshing(false)];
    A --> I[Render <header>];
    I --> J[Left Dummy Element];
    I --> K[Title: "Attendance"];
    I --> L[Refresh Button];
    L --> E;
    L --> M[RefreshCw Icon];
    M -- isRefreshing --> N{Animate Spin};
```

## 4. 主要な関数・コンポーネント

-   **`MobileHeader`**:
    -   **役割**: モバイルデバイス向けのヘッダーコンポーネントをレンダリングします。タイトルとリフレッシュボタンを表示します。
    -   **入力**:
        -   `email` (string): ユーザーのメールアドレス (現在は使用されていませんが、将来的な拡張のために定義されています)。
        -   `permissions` (UserPermissions): ユーザーの権限情報 (現在は使用されていません)。
        -   `unreadCount` (number): 未読メッセージ数 (現在は使用されていません)。
        -   `teams` (Array of Pick<Team, 'id' | 'name' | 'logo_url'>): ユーザーが所属するチームのリスト (現在は使用されていません)。
        -   `globalData` (GlobalData): アプリケーション全体で共有されるグローバルデータ (現在は使用されていません)。
    -   **出力**: React Element (ヘッダーコンポーネント)。

-   **`handleRefresh`**:
    -   **役割**: ページをリフレッシュするためのロジックを実行します。ローディング状態を一時的に表示し、`router.refresh()` を呼び出してページを更新します。
    -   **入力**: なし。
    -   **出力**: なし (副作用として `isRefreshing` の状態更新と `router.refresh()` の実行)。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**:
    -   直接的なSupabaseテーブルの利用はありません。`@/types/app` で定義された型を参照していますが、これらの型がSupabaseテーブルに対応している可能性はあります。

-   **インポートしている主要ライブラリ**:
    -   `next/navigation`: Next.js のルーティング機能。`useRouter` を使用。
    -   `lucide-react`: アイコンライブラリ。`RefreshCw` アイコンを使用。
    -   `@/components/ui/button`: Shadcn/ui の Button コンポーネント。
    -   `@/lib/utils`: ユーティリティ関数。`cn` (classnames) を使用。

-   **依存している環境変数**:
    -   直接的に依存している環境変数はコード上見られません。

## 6. セキュリティ・パフォーマンス上の注意点
-   **パフォーマンス**:
    -   `router.refresh()` は、サーバーコンポーネントからデータを再フェッチするため、更新頻度が高い場合やデータ量が多い場合はパフォーマンスに影響を与える可能性があります。
    -   `setTimeout(() => setIsRefreshing(false), 1000)` により、ローディング表示が1秒間持続します。これは視覚的なフィードバックのためですが、リフレッシュが完了する前にユーザーが再度操作した場合の考慮が必要です。
-   **セキュリティ**:
    -   `email`, `permissions`, `teams`, `globalData` といったプロパティが定義されていますが、このコンポーネント内では直接利用されていません。これらのデータがクライアントサイドに渡される場合、機密情報が含まれていないか、または適切に処理されているかを確認する必要があります。App Router では、サーバーコンポーネントでデータを取得し、クライアントコンポーネントに渡すのが一般的ですが、そのデータの取得元と内容には注意が必要です。
    -   `router.refresh()` は、クライアントサイドからの操作でサーバーサイドのデータを更新するトリガーとなるため、APIルートやミューテーションのセキュリティ（認証、認可、入力バリデーション）が適切に実装されていることが重要です。
```