```markdown
---
source_hash: b2ed7214697dae807e653fa7c6e16c01
---

# add-to-calendar.tsx の解説

## 1. 概要
このコンポーネントは、イベント情報をカレンダーに追加するためのUIを提供します。
GoogleカレンダーとAppleカレンダー(iCal)への追加オプションをドロップダウンメニュー形式で表示します。
ユーザーはボタンをクリックすることで、イベントをそれぞれのカレンダーサービスに簡単に登録できます。

## 2. 設計意図と役割
イベント情報をユーザーのパーソナルカレンダーに登録する利便性を提供するために、このコンポーネントは作成されました。
React Server Components (RSC) 環境下でクライアントサイドでのインタラクションを可能にするため、`"use client";` ディレクティブが使用されています。
UIライブラリとしてshadcn/uiの`Button`、`DropdownMenu`コンポーネントを利用し、視覚的な統一性とアクセシビリティを確保しています。
カレンダーURL生成およびiCalファイルダウンロード機能は、`@/lib/calendar`モジュールに委譲されており、関心の分離が図られています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ユーザー] --> B(Button クリック);
    B --> C{DropdownMenu 開く};
    C --> D(DropdownMenuItem: Googleカレンダー);
    C --> E(DropdownMenuItem: Appleカレンダー(iCal));
    D --> F[handleGoogle 関数実行];
    F --> G(getGoogleCalendarUrl 関数呼び出し);
    G --> H[GoogleカレンダーURL生成];
    H --> I(window.open で新規タブ開く);
    E --> J[handleICS 関数実行];
    J --> K(downloadICSFile 関数呼び出し);
    K --> L[iCal ファイル生成・ダウンロード];
```

## 4. 主要な関数・コンポーネント
- **AddToCalendarButton**:
    - **役割**: イベント情報をカレンダーに追加するためのUIコンポーネント。
    - **Props**:
        - `event`: 追加するイベントの詳細情報を含むオブジェクト。
            - `title` (string): イベントのタイトル。
            - `start_at` (string): イベントの開始日時 (ISO 8601形式などが想定される)。
            - `end_at` (string | null): イベントの終了日時 (オプション)。
            - `location` (string | null): イベントの場所 (オプション)。
            - `description` (string | null): イベントの説明 (オプション)。
    - **内部関数**:
        - `handleGoogle()`: Googleカレンダーへの追加処理を実行。`getGoogleCalendarUrl`を呼び出し、生成されたURLを新しいタブで開く。
        - `handleICS()`: Appleカレンダー(iCal)への追加処理を実行。`downloadICSFile`を呼び出し、iCalファイルをダウンロードさせる。
    - **返り値**: `DropdownMenu` コンポーネント。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: (直接的な依存関係はコードからは読み取れませんが、`event`オブジェクトの構造から、イベント情報を管理するテーブルが存在することが推測されます。例: `events`テーブル)
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの作成。
    - `shadcn/ui`:
        - `Button`: ボタンUI。
        - `DropdownMenu`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuTrigger`: ドロップダウンメニューUI。
    - `lucide-react`:
        - `CalendarPlus`: カレンダー追加アイコン。
        - `Download`: ダウンロードアイコン。
        - `ExternalLink`: 外部リンクアイコン。
    - `@/lib/calendar`:
        - `getGoogleCalendarUrl`: GoogleカレンダーURL生成関数。
        - `downloadICSFile`: iCalファイルダウンロード関数。

- **依存している環境変数**: (コードからは直接的な依存関係は読み取れません。)

## 6. セキュリティ・パフォーマンス上の注意点
- **クライアントサイド実行**: `"use client";` ディレクティブにより、このコンポーネントはクライアントサイドで実行されます。サーバーサイドでのレンダリングやデータ取得が主となるアプリケーションにおいては、クライアントサイドJavaScriptのバンドルサイズ増加に注意が必要です。
- **外部サービス連携**: GoogleカレンダーやiCalファイル生成は、外部サービスとの連携を伴います。URL生成やファイル生成ロジック (`@/lib/calendar`内) が、不適切な入力に対して脆弱でないか、また、生成されるデータが標準に準拠しているかを確認することが重要です。
- **UX/パフォーマンス**: `window.open` による新しいタブの開き方が、ブラウザのポップアップブロッカーにブロックされる可能性があります。また、`downloadICSFile` が直接ファイルダウンロードをトリガーするため、ユーザーの意図しないダウンロードが発生しないよう、UI/UXには配慮が必要です。
- **データバリデーション**: `event` オブジェクトの各プロパティ（特に`start_at`などの日付形式）は、`@/lib/calendar`内の関数で期待される形式であることを保証する必要があります。必要に応じて、親コンポーネントやデータ取得時にバリデーションを行うことが推奨されます。
```