```markdown
---
source_hash: 7e15fc0791c05261a11a64e229c8fe05
---

# src/app/(legal)/terms/page.tsx の解説

## 1. 概要
このページは、Attendance Recordサービスの利用規約を表示するためのものです。ユーザーはサービスを利用する前に、この利用規約を確認できます。

## 2. 設計意図と役割
このファイルは、Next.jsのApp Routerを使用して、利用規約ページを静的にレンダリングするためのReactコンポーネントです。UIコンポーネントライブラリ（Shadcn UI）を活用し、見やすく整理されたデザインで利用規約を表示します。これにより、ユーザーは規約内容を容易に理解できるようになります。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Page Render] --> B{Layout Container};
    B --> C[Button Component for Back Navigation];
    C --> D[Link to /login];
    B --> E[Card Component for Terms Content];
    E --> F[CardHeader with Title "利用規約"];
    E --> G[CardContent with Terms Text];
    G --> H[Paragraph: Introduction];
    G --> I[Heading: Article 1 - Application];
    G --> J[Paragraph: Article 1 Content];
    G --> K[Heading: Article 2 - Prohibited Actions];
    G --> L[Unordered List: Prohibited Actions];
    G --> M[Heading: Article 3 - Disclaimer];
    G --> N[Paragraph: Article 3 Content];
    G --> O[Paragraph: Last Updated Date];
```

## 4. 主要な関数・コンポーネント
- **`TermsPage`**:
    - 役割: 利用規約ページ全体をレンダリングするReact関数コンポーネント。
    - 入力: なし
    - 出力: JSX要素 (利用規約ページUI)

- **`Button` (from "@/components/ui/button")**:
    - 役割: 「戻る」ボタンのUIコンポーネント。`variant="ghost"`と`asChild`プロパティで、リンクとして機能し、スタイルを適用しています。
    - 入力: `variant`, `asChild`, `className`, `children` (Linkコンポーネント)
    - 出力: ボタン要素

- **`Link` (from "next/link")**:
    - 役割: `href`属性で指定されたURLへのナビゲーションリンクを生成するコンポーネント。
    - 入力: `href`, `children`
    - 出力: リンク要素

- **`ArrowLeft` (from "lucide-react")**:
    - 役割: 戻るアイコンとして使用されるSVGコンポーネント。
    - 入力: `className`, `h`, `w` (サイズ属性)
    - 出力: SVGアイコン要素

- **`Card`, `CardContent`, `CardHeader`, `CardTitle` (from "@/components/ui/card")**:
    - 役割: 利用規約のコンテンツをカード形式で囲み、見やすく表示するためのUIコンポーネント。`CardTitle`は「利用規約」のタイトルを表示します。
    - 入力: `className`, `children`
    - 出力: カードUI要素

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: なし
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築
    - `next/link`: クライアントサイドナビゲーション
    - `lucide-react`: アイコンライブラリ
    - `@/components/ui/card`: Shadcn UIのカードコンポーネント
    - `@/components/ui/button`: Shadcn UIのボタンコンポーネント
- **依存している環境変数**: なし

## 6. セキュリティ・パフォーマンス上の注意点
- **セキュリティ**:
    - このページは静的にレンダリングされるため、ユーザー固有のデータは含まれていません。
    - 利用規約のテキストはハードコードされているため、変更管理には注意が必要です。
- **パフォーマンス**:
    - ページは静的にレンダリングされるため、初回ロードは高速です。
    - 依存するUIコンポーネントやアイコンは、必要最小限に抑えられており、パフォーマンスへの影響は少ないと考えられます。
```