```markdown
---
source_hash: 83036ed7b5650d0f3cb3e0de24f90ec0
---

# mobile-nav.tsx の解説

## 1. 概要
このコンポーネントは、モバイルデバイス向けのナビゲーションバーを提供します。画面下部に固定表示され、主要なページへのリンクとメニューボタンを備えています。未読のお知らせ数も表示されます。

## 2. 設計意図と役割
モバイルファーストなUI/UXを実現するため、画面下部に常駐するナビゲーションバーとして実装されています。`next/link`によるクライアントサイドナビゲーション、`lucide-react`によるアイコン、`shadcn/ui`の`Sheet`コンポーネントによるメニュー開閉機能を利用しています。`usePathname`フックで現在のパスを取得し、アクティブなリンクを視覚的に示します。`cn`ユーティリティ関数は、Tailwind CSSのクラスを効率的に結合するために使用されています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[MobileNav Component] --> B{usePathname};
    A --> C[useState: open];
    A --> D[cn utility];
    A --> E[Link to Home];
    A --> F[Link to Events];
    A --> G[Link to Information];
    A --> H[Sheet for Menu];
    H --> H1[SheetTrigger];
    H --> H2[SheetContent];
    H2 --> I[SidebarContent Component];
    G --> G1{Unread Count Display};
    E -- Active? --> E_Style(Primary Text);
    F -- Active? --> F_Style(Primary Text);
    G -- Active? --> G_Style(Primary Text);
    H1 -- Open? --> H_Style(Primary Text);
    E -- Inactive --> E_Style(Slate-400/600);
    F -- Inactive --> F_Style(Slate-400/600);
    G -- Inactive --> G_Style(Slate-400/600);
    H1 -- Closed --> H_Style(Slate-400/600);
```

## 4. 主要な関数・コンポーネント
- **`MobileNav`**:
    - **役割**: モバイルデバイス用のボトムナビゲーションバーをレンダリングするReactコンポーネント。
    - **Props**:
        - `email`: ユーザーのメールアドレス (SidebarContentへ渡される)
        - `permissions`: ユーザーの権限情報 (SidebarContentへ渡される)
        - `unreadCount`: 未読のお知らせ数 (表示およびSidebarContentへ渡される)
        - `teams`: 所属チームのリスト (SidebarContentへ渡される)
        - `globalData`: グローバルなアプリケーションデータ (SidebarContentへ渡される)
    - **内部ロジック**:
        - `usePathname()`: 現在のURLパスを取得し、アクティブなナビゲーションリンクを判定。
        - `useState(false)`: `Sheet`コンポーネントの開閉状態を管理。
        - `isActive(path)`: 指定されたパスが現在のパスと一致するかどうかを判定するヘルパー関数。
        - `Link`コンポーネント: 各ナビゲーション項目へのルーティング。`cn`でクラスを条件付きで適用。
        - `Sheet`, `SheetTrigger`, `SheetContent`: `shadcn/ui`のモーダル/サイドパネルコンポーネント。メニュー表示に使用。
        - `Bell`アイコンのバッジ: `unreadCount`が0より大きい場合に表示。
        - `SidebarContent`コンポーネント: メニュー（`SheetContent`内）として描画される。
- **`cn`**:
    - **役割**: Tailwind CSSのクラス名を効率的に結合・管理するユーティリティ関数。`clsx`ライブラリをラップしている。
- **`LayoutDashboard`, `Calendar`, `Bell`, `Menu`**:
    - **役割**: `lucide-react`ライブラリから提供されるアイコンコンポーネント。ナビゲーション項目を視覚的に表現する。
- **`Sheet`, `SheetContent`, `SheetTrigger`, `SheetHeader`, `SheetTitle`, `SheetDescription`**:
    - **役割**: `shadcn/ui`ライブラリから提供される、スワイプインするサイドパネル（モーダル）を実装するためのコンポーネント群。メニュー表示に使用。
- **`SidebarContent`**:
    - **役割**: サイドメニューの内容をレンダリングする別のコンポーネント。`mobile-nav.tsx`からPropsを受け取り、ナビゲーションリンクやユーザー情報などを表示する。`onNavClick`コールバックを受け取り、メニューを閉じる。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: 直接の利用はありませんが、`props`として渡される`email`, `permissions`, `teams`, `globalData`はSupabaseから取得されたデータであると想定されます。
- **インポートしている主要ライブラリ**:
    - `next/link`: クライアントサイドナビゲーション
    - `next/navigation`: `usePathname`フック
    - `clsx`: クラス名結合ユーティリティ (おそらく`@/lib/utils`内で利用)
    - `lucide-react`: アイコン
    - `@/components/ui/sheet`: `shadcn/ui`のSheetコンポーネント
    - `@/components/ui/sheet`: `shadcn/ui`のSheetコンポーネント
    - `@/lib/utils`: `cn`ユーティリティ関数
    - `@/components/mobile-nav`: このファイル自体
    - `@/components/sidebar-content`: サイドメニューの中身をレンダリングするコンポーネント
    - `react`: `useState`
    - `@/types/app`: `GlobalData`, `UserPermissions`, `Team`型定義
- **依存している環境変数**: 直接的な環境変数の使用はありません。

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - モバイルナビゲーションは常に画面に表示されるため、レンダリングパフォーマンスは重要です。`Link`コンポーネントの使用により、クライアントサイドでの高速なページ遷移が実現されています。
    - `cn`ユーティリティによるクラス名の効率的な結合は、Reactの再レンダリング時のパフォーマンスに寄与します。
    - `unreadCount`の更新頻度が高い場合、コンポーネントの再レンダリングを最適化するために`React.memo`などの利用を検討する余地があります（ただし、現時点では`useState`で管理されているため、`open`状態の変更で再レンダリングは発生します）。
- **セキュリティ**:
    - このコンポーネント自体は直接的なセキュリティリスクを抱えるものではありませんが、`props`として渡される`email`, `permissions`, `teams`, `globalData`には機密情報が含まれる可能性があります。これらのデータは、APIルートやサーバーコンポーネントで適切に認証・認可された後に渡される必要があります。
    - `unreadCount`は、認証されたユーザーにのみ表示されるべき情報であり、クライアントサイドでのみ管理されていると仮定すると、偽装されるリスクがないか注意が必要です。本来はバックエンドからの取得・検証が必要です。
    - `env(safe-area-inset-bottom)`を使用しており、iPhoneなどのノッチやホームインジケーター部分との重なりを考慮したUI設計がなされています。これはクロスプラットフォームの互換性に関わる部分です。