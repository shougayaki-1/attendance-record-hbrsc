---
source_hash: 47d73ef991d518d71517d5c5a735cfe3
---

# src/components/team-nav.tsx の解説

## 1. 概要
`TeamNav` コンポーネントは、特定のチームに関連するナビゲーションリンクを表示します。
ユーザーのロールに基づいて、表示されるリンクが動的に変更されます。
これにより、チーム内の各セクションへのアクセスを、権限に応じて制御します。

## 2. 設計意図と役割
このコンポーネントは、Next.jsアプリケーションにおけるチーム固有のナビゲーションハブとしての役割を担います。
`usePathname` フックを活用して現在のURLを把握し、アクティブなリンクを視覚的に表示します。
`permissions.ts` からインポートされる `hasRole` 関数と連携し、ユーザーのロール（`Role` 型）に基づいて、メンバー、分析、設定といった管理機能へのアクセスを制御します。
これにより、ユーザーは自身の権限に応じた機能のみにアクセスできるようになり、UIの簡潔さとセキュリティを両立させています。
`lucide-react` によるアイコン表示、`cn` によるクラス名の動的な結合、Tailwind CSS によるスタイリングといった、モダンなフロントエンド開発のプラクティスを採用しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[TeamNav Component] --> B(usePathname Hook);
    A --> C(Props: teamId, role);
    C --> D{Define links array};
    D -- Each link object --> E[href, label, icon, show];
    B -- Current pathname --> F{Filter links based on link.show};
    hasRole(role, requiredRole) -- Used within link.show --> F;
    F -- Visible links --> G[Map over filtered links];
    G --> H{Render Link component for each visible link};
    H --> I[Apply active/inactive styling using cn and isActive flag];
    I --> J(Rendered Navigation UI);
```

## 4. 主要な関数・コンポーネント
- **`TeamNav({ teamId, role }: Props)`**:
    - **役割**: チームメンバー向けのナビゲーションリンクを生成し、表示するReactコンポーネント。
    - **入力**:
        - `teamId` (string): 現在操作しているチームのID。URL生成に使用される。
        - `role` (Role): 現在ログインしているユーザーのロール。リンクの表示/非表示を制御するために使用される。
    - **出力**: チームナビゲーションUI（`div` 要素内に `nav` 要素と `Link` コンポーネントのリスト）。

- **`usePathname()`**:
    - **役割**: 現在のURLパスを取得するNext.jsのフック。
    - **出力**: 現在のURLパス文字列 (例: `/teams/abc/dashboard`)。

- **`cn(...className)`**:
    - **役割**: Tailwind CSSのクラス名を条件付きで結合するためのユーティリティ関数（`@/lib/utils` からインポート）。
    - **入力**: 複数のクラス名文字列。
    - **出力**: 結合された単一のクラス名文字列。

- **`hasRole(role: Role, requiredRole: 'admin' | 'manager' | ...)`**:
    - **役割**: ユーザーが特定のロールを持っているかどうかを判定する関数（`@/lib/permissions` からインポート）。
    - **入力**:
        - `role` (Role): ユーザーの現在のロール。
        - `requiredRole` (string): 判定したいロール名。
    - **出力**: boolean (true: ロールを持っている, false: ロールを持っていない)。

- **`Link` (Next.js)**:
    - **役割**: クライアントサイドでのルーティングを可能にするNext.jsのコンポーネント。
    - **入力**: `href`, `children`, `className` など。
    - **出力**: ナビゲーションリンクとして機能するHTML `<a>` タグ。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: 直接は参照していませんが、`role` の取得元として認証・認可システム（Supabase Authなど）が背後にあることが想定されます。
- **インポートしている主要ライブラリ**:
    - `next/link`: Next.jsのクライアントサイドナビゲーション。
    - `next/navigation`: Next.jsのナビゲーション関連フック（`usePathname`）。
    - `lucide-react`: アイコンライブラリ。
    - `@/lib/utils`: `cn` ユーティリティ関数（Tailwind CSSクラス名結合）。
    - `@/lib/permissions`: `hasRole` 関数（ロールベースのアクセス制御）。
- **依存している環境変数**: 明示的に依存している環境変数はコード内では見られませんが、`role` の取得や認証システムに関連するものが間接的に必要になる可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **ロールベースのアクセス制御**: `hasRole` 関数によるリンクの表示制御は、UI上の制御に留まります。実際のデータアクセスや操作の保護には、サーバーサイドでの権限チェックやSupabase RLS（Row Level Security）などの追加的なセキュリティ対策が不可欠です。
- **パフォーマンス**:
    - `usePathname` はクライアントサイドでのみ動作するため、SSR/SSGのパフォーマンスに直接影響を与えません。
    - `links.filter` と `.map` によるリンクのレンダリングは、リンク数が多くない限りパフォーマンスへの影響は軽微です。
    - `overflow-x-auto` と `no-scrollbar` により、リンクが多い場合でも横スクロールで対応し、UIの崩れを防いでいます。
    - `cn` ユーティリティによるクラス名の効率的な結合は、スタイリングのパフォーマンスに貢献します。
- **URL設計**: リンクの `href` は `/teams/[teamId]/...` の形式になっており、`/teams/:teamId` のような動的ルートセグメントがNext.jsで正しく設定されていることを前提としています。
- **クライアントサイドコンポーネント**: `"use client";` ディレクティブが付与されており、このコンポーネントはクライアントサイドでレンダリングされます。