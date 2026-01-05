---
source_hash: 62395c5279231d10afcc811b7751f038
---

# announcement-card.tsx の解説

## 1. 概要
このコンポーネントは、お知らせ情報をカード形式で表示するためのUI部品です。未読、重要度、予約済みなどの状態に応じて、見た目が変化します。ユーザーがクリックすると、詳細ページへ遷移します。

## 2. 設計意図と役割
`AnnouncementCard` コンポーネントは、アプリケーション内でお知らせ情報を視覚的に表現する責務を担います。
**主要な設計意図**:
*   **状態に応じた視覚的フィードバック**: 未読、重要、予約済みといったお知らせの状態を、カードの装飾（色、アイコン、バッジ）で直感的にユーザーに伝えます。
*   **ユーザー体験の向上**: カードはクリック可能であり、`next/link` を使用してスムーズなページ遷移を提供します。`prefetch={true}` により、ホバー時に詳細ページのデータをプリフェッチし、遷移速度を向上させます。
*   **UIコンポーネントの再利用**: `shadcn/ui` の `Card`、`CardContent`、`Badge` などのコンポーネントを利用し、一貫性のあるUIデザインと開発効率を実現しています。
*   **サーバーサイドレンダリングとの連携**: `use client` ディレクティブにより、クライアントサイドでのインタラクティブなレンダリングを可能にしています。
*   **レスポンシブデザイン**: `w-full` クラスなどを利用し、様々な画面サイズに対応します。

**使用している技術スタック**:
*   **React**: UIコンポーネントの構築に使用。
*   **Next.js**: `next/link` によるルーティングとプリフェッチ機能を利用。
*   **date-fns**: 日付のフォーマット処理に使用。
*   **lucide-react**: アイコン表示に使用。
*   **shadcn/ui**: UIコンポーネント（Card, Badgeなど）の提供。
*   **Tailwind CSS**: スタイリングに使用。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[AnnouncementCard コンポーネント] --> B{Props: announcement, currentUserId};
    B --> C[isRead 判定 (announcement_reads)];
    B --> D[isImportant 判定 (importance)];
    B --> E[isScheduled 判定 (scheduled_at, created_at)];
    C & D & E --> F{borderClass 決定};
    F --> G[Link コンポーネント];
    G --> H[Card コンポーネント];
    H --> I[CardContent コンポーネント];
    I --> J{アイコン表示 (isScheduled, isImportant, isRead)};
    I --> K{チーム情報表示 (OptimizedAvatar, teams.name)};
    I --> L{日時表示 (format)};
    I --> M{予約済みバッジ表示 (isScheduled)};
    I --> N{NEWバッジ表示 (!isRead, !isScheduled)};
    I --> O{タイトル・本文表示 (title, content)};
    I --> P{既読/詳細遷移アイコン表示 (isRead, ChevronRight)};
    G -- href --> Q[/information/${info.id}];
```

## 4. 主要な関数・コンポーネント
- **AnnouncementCard({ announcement: info, currentUserId })**:
    - **役割**: お知らせ情報をカード形式で表示するReactコンポーネント。
    - **入力**:
        - `announcement`: `AnnouncementWithTeam` 型。表示するお知らせの詳細情報（ID, タイトル, 本文, 作成日時, 重要度, 予約日時, 既読情報, 関連チーム情報など）。
        - `currentUserId`: 現在ログインしているユーザーのID。お知らせの既読判定に使用。
    - **出力**: `Link` コンポーネントでラップされた `Card` コンポーネント。
- **isRead**:
    - **役割**: 現在のユーザーがお知らせを読んだかどうかを判定するブール値。
    - **ロジック**: `announcement.announcement_reads` 配列内に、`currentUserId` と一致する `user_id` を持つ要素が存在するかどうかで判定。
- **isImportant**:
    - **役割**: お知らせが重要（high）かどうかを判定するブール値。
    - **ロジック**: `announcement.importance` が `'high'` であるかどうかで判定。
- **isScheduled**:
    - **役割**: お知らせが未来の指定日時に予約されているかどうかを判定するブール値。
    - **ロジック**: `announcement.scheduled_at` が存在し、それが現在日時よりも未来であるかどうかで判定。存在しない場合は `created_at`、それも存在しない場合は現在日時を基準とする。
- **borderClass**:
    - **役割**: カードの左端のボーダーと背景色、透明度を決定するCSSクラス文字列。
    - **ロジック**: `isScheduled`, `isImportant`, `isRead` の状態に応じて動的に生成される。
- **OptimizedAvatar**:
    - **役割**: チームのロゴ画像を表示するためのコンポーネント。ロゴがない場合はチーム名の最初の文字を表示。
    - **依存**: `next/image` の最適化機能を利用。
- **format**:
    - **役割**: `date-fns` ライブラリの関数。日付を指定されたフォーマット（`M/d HH:mm`）に変換し、日本語ロケールを適用。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル (推測)**:
    - `announcements`: お知らせの基本情報（id, title, content, importance, scheduled_at, created_atなど）。
    - `teams`: チーム情報（id, name, logo_urlなど）。`announcements` テーブルとリレーション。
    - `announcement_reads`: お知らせの既読情報（user_id, announcement_idなど）。`announcements` テーブルとリレーション。
- **インポートしている主要ライブラリ**:
    - `next/link`: クライアントサイドナビゲーション。
    - `date-fns`: 日付フォーマット。
    - `lucide-react`: アイコン。
    - `@/components/ui/badge`: UIバッジコンポーネント。
    - `@/components/ui/card`: UIカードコンポーネント。
    - `@/components/optimized-avatar`: カスタムアバターコンポーネント。
    - `@/types/app`: `AnnouncementWithTeam` 型定義。
- **依存している環境変数**:
    - 特になし（このコンポーネント単体では直接参照するものはない）。

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - `next/link` の `prefetch={true}` により、カードホバー時の詳細ページ遷移が高速化されます。
    - `OptimizedAvatar` コンポーネントは、Next.jsの画像最適化機能を利用しており、画像表示のパフォーマンス向上に寄与します。
    - `CardContent` 内の `flex-1 min-w-0` は、要素が親コンテナからはみ出さないようにするためのCSSテクニックであり、パフォーマンスに直接影響するものではありませんが、レイアウトの安定化に役立ちます。
- **セキュリティ**:
    - **データ取得**: このコンポーネントはサーバーから渡された `announcement` データに依存しています。データの整合性や、必要に応じてクライアントサイドでの過度なデータ操作が行われないよう、API層でのバリデーションが重要です。
    - **ユーザーID**: `currentUserId` は、クライアントサイドで渡されるため、その値の正当性はサーバー側で保証される必要があります。
    - **クロスサイトスクリプティング (XSS)**: `title` および `content` の表示において、サニタイズ処理が施されていない場合、悪意のあるスクリプトが混入するリスクがあります。Next.jsのデフォルトではHTMLサニタイズは行われないため、必要に応じてサードパーティライブラリ（例: `dompurify`）でのサニタイズを検討してください。ただし、このコンポーネントはマークアップされたHTMLではなくプレーンテキストを想定している可能性が高いです。
    - **リンク先**: `href={`/information/${info.id}`}` の `info.id` が正しくサニタイズされていることを確認してください。通常、IDは数値であるため問題は少ないですが、安全のためIDのバリデーションは重要です。
---