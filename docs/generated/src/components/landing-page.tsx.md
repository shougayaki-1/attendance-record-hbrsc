```markdown
---
source_hash: 7ead9d996f54d9ddf9ab15eed3bd989c
---

# src/components/landing-page.tsx の解説

## 1. 概要
このコンポーネントは、チーム管理プラットフォーム「Attendance」のランディングページ（LP）を提供します。
ユーザーはここでサービスの概要を把握し、チーム管理者またはメンバーとして利用を開始するための導線にアクセスできます。
ログイン不要で出欠管理ができる手軽さをアピールする、プロモーションおよび初期導入口としての役割を担います。

## 2. 設計意図と役割
Attendanceプラットフォームの最初の接点として、サービスの価値を効果的に伝え、ユーザーの興味を引きつけることを目的としています。
特に、「ITが苦手な保護者でも簡単に使える」というUXの核となる部分を、マジックリンク機能などを前面に出して強調しています。
Next.js App Router環境下でのクライアントコンポーネントとして動作し、インタラクティブなUI要素（モーダルダイアログ、アニメーションなど）を提供します。
UIフレームワークとしてTailwind CSSとShadcn/uiを採用し、モダンで洗練されたデザインと迅速な開発を両立させています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ユーザーが / URL にアクセス] --> B{LandingPage コンポーネントレンダリング};
    B --> C[Header コンポーネント];
    C --> D[Logo (CheckSquare, Attendance)];
    C --> E[Navigation (Login Link)];
    C --> F[Dialog Trigger (はじめる Button)];
    F --> G{StartDialogContent コンポーネント};
    G --> H[Dialog Content (どちらで始めますか？)];
    H --> I[Link (チーム管理者 /login?next=/onboarding?mode=create)];
    H --> J[Link (保護者・メンバー /login?next=/onboarding?mode=join)];
    B --> K[Main コンテンツ];
    K --> L[Hero Section];
    L --> M[Badge, Heading, Paragraph, CTA Button (Dialog Trigger)];
    L --> N[Smartphone Mockup];
    K --> O[Section 2: 保護者メリット (Mail, Shield, WifiOff Icons)];
    K --> P[Section 3: 管理者メリット (BellRing, BarChart3, FileText Icons)];
    P --> Q[UI Mock: テンプレート選択画面風];
    K --> R[Section 4: 拡張機能 (Users, Calendar, Smartphone Icons)];
    K --> S[Section 5: 組織管理 (Users, QrCode, Lock Icons)];
    K --> T[Section 6: 分析・データ (TrendingUp, PieIcon, Users Icons)];
    T --> U[UI Mock: 統計画面風];
    K --> V[Section 7: 導入事例・ユースケース];
    K --> W[Section 8: クロージング (CTA Button (Dialog Trigger))];
    B --> X[Footer コンポーネント];
    X --> Y[Logo (CheckSquare, Attendance)];
    X --> Z[Links (Terms, Privacy, Login)];
```

## 4. 主要な関数・コンポーネント
- **`StartDialogContent`**:
    - **役割**: ユーザーが「はじめる」ボタンをクリックした際に表示されるダイアログの内容を定義します。
    - **入出力**:
        - **入力**: なし。
        - **出力**: ユーザーを「チーム管理者」または「保護者・メンバー」のオンボーディングフローへ誘導する2つのリンクを含むダイアログUI。
- **`LandingPage`**:
    - **役割**: アプリケーション全体のランディングページUIを構築します。ヘッダー、メインコンテンツ（複数のセクション）、フッターを含みます。
    - **入出力**:
        - **入力**: なし。
        - **出力**: ランディングページ全体のReact Element。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: なし。このコンポーネントはUI表示に特化しており、直接的なデータ永続化処理は行いません。
- **インポートしている主要ライブラリ**:
    - `next/link`: クライアントサイドルーティング。
    - `next/image`: 画像最適化（本コードには直接使用されていませんが、UIライブラリ経由で利用される可能性あり）。
    - `lucide-react`: アイコンライブラリ。
    - `@/components/ui/*`: Shadcn/uiのUIコンポーネント（`Button`, `Card`, `Badge`, `Avatar`, `Dialog`など）。
- **依存している環境変数**: なし。

## 6. セキュリティ・パフォーマンス上の注意点
- **クライアントコンポーネント**: `"use client";` ディレクティブにより、このファイルはクライアントサイドでのみ実行されます。SEOへの影響を考慮し、重要なコンテンツはサーバーサイドレンダリング可能なコンポーネントで提供することも検討すべきです。
- **パフォーマンス**:
    - 大量のアイコンがインポートされています。必要最低限のアイコンのみをインポートするか、動的なインポートを検討することで、初期ロード時間を短縮できます。
    - アニメーション（`animate-in`）は、過度な使用がパフォーマンスに影響する可能性があります。適切に管理・最適化してください。
    - 画像（モックアップ内の画像など）は、`next/image` を使用して遅延ロードや最適化を行うことを推奨します。
- **セキュリティ**:
    - リンク先のURL (`/login?next=...`) について、`next` パラメータの値が適切にサニタイズされていることを確認してください。Open Redirect Vulnerability のリスクがあります。
    - UIコンポーネントは外部からの直接的な入力を受け付けないため、このコンポーネント自体に直接的なセキュリティ脆弱性はありませんが、依存するライブラリの脆弱性には注意が必要です。
```