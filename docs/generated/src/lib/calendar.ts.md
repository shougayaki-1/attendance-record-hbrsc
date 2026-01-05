```markdown
---
source_hash: cbe9a39b237f3287be94bb61be7baff9
---

# calendar.ts の解説

## 1. 概要
このファイルは、イベントデータをGoogleカレンダーのURLやICSファイル形式に変換するためのユーティリティ関数を提供します。これにより、ユーザーは簡単にイベントをカレンダーに追加したり、共有したりできます。

## 2. 設計意図と役割
イベント管理機能において、外部カレンダーサービスとの連携は不可欠です。このファイルは、アプリケーション内で定義されたイベント情報（タイトル、日時、場所、説明）を、Googleカレンダーが解釈できるURL形式や、汎用的なICS（iCalendar）フォーマットに変換する責務を担います。
`date-fns` ライブラリは、日付のフォーマット処理を効率的かつ信頼性高く行うために利用されています。特に、UTC基準での日付フォーマットは、APIとの連携や異なるタイムゾーン環境での正確性を担保するために重要です。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[EventData Object] --> B{formatToICSDate};
    A --> C{getGoogleCalendarUrl};
    A --> D{generateICSContent};
    A --> E{downloadICSFile};

    B -- Formats ISO String --> F[ICS Date String];
    C -- Uses --> B;
    D -- Uses --> B;
    D -- Uses --> G[crypto.randomUUID];
    E -- Uses --> D;
    E -- Creates --> H[Blob];
    E -- Creates --> I[URL Object];
    E -- Creates --> J[Anchor Element];
    J --> K[Click Event];

    subgraph Helper Functions
        B
    end

    subgraph Public APIs
        C
        D
        E
    end
```

## 4. 主要な関数・コンポーネント

- **`formatToICSDate(isoDateStr: string): string`**:
    - **役割**: ISO 8601形式のUTC日付文字列を受け取り、ICS（iCalendar）フォーマットで要求される `YYYYMMDDTHHMMSSZ` 形式のUTC日付文字列に変換します。末尾に `Z` を付加し、UTCであることを明示します。
    - **入出力**:
        - **入力**: `isoDateStr` (string) - ISO 8601形式のUTC日付文字列。
        - **出力**: (string) - `YYYYMMDDTHHMMSSZ` 形式のUTC日付文字列。

- **`getGoogleCalendarUrl(event: EventData): string`**:
    - **役割**: `EventData` オブジェクトを受け取り、Googleカレンダーでイベントを作成するためのテンプレートURLを生成します。イベントのタイトル、開始日時、終了日時（指定がない場合は開始時刻から1時間後）、詳細、場所を含めることができます。
    - **入出力**:
        - **入力**: `event` (EventData) - イベントの詳細情報を持つオブジェクト。
        - **出力**: (string) - GoogleカレンダーのURL。

- **`generateICSContent(event: EventData): string`**:
    - **役割**: `EventData` オブジェクトを受け取り、iCalendar（.ics）ファイルの内容となる文字列を生成します。カレンダーのヘッダー、イベント情報（UID、作成日時、開始/終了日時、タイトル、説明、場所）を含みます。
    - **入出力**:
        - **入力**: `event` (EventData) - イベントの詳細情報を持つオブジェクト。
        - **出力**: (string) - ICSファイルの内容を表す文字列。

- **`downloadICSFile(event: EventData)`**:
    - **役割**: `EventData` オブジェクトを受け取り、`generateICSContent` で生成されたICSコンテンツを基に、ブラウザ上でICSファイルをダウンロードさせるための処理を実行します。ファイル名はイベントのタイトルをサニタイズしたものが使用されます。
    - **入出力**:
        - **入力**: `event` (EventData) - イベントの詳細情報を持つオブジェクト。
        - **出力**: なし (ブラウザのダウンロード機能を発火させます)。

## 5. データモデル・依存関係
- **データモデル**:
  ```typescript
  type EventData = {
    title: string; // イベントのタイトル
    start_at: string; // イベントの開始日時 (ISO 8601形式)
    end_at: string | null; // イベントの終了日時 (ISO 8601形式、nullの場合は開始時刻+1時間とみなされる)
    location: string | null; // イベントの場所
    description: string | null; // イベントの説明
  };
  ```
- **インポートしている主要ライブラリ**:
    - `date-fns`: 日付のフォーマット処理に使用。
- **依存している環境変数**:
    - なし (コード内で直接参照される環境変数はありません)。

## 6. セキュリティ・パフォーマンス上の注意点
- **ファイル名のサニタイズ**: `downloadICSFile` 関数内で、イベントタイトルからファイル名として不正な文字 (`/ \ ? % * : | " < >`) をアンダースコア (`_`) に置換しています。これにより、OSやブラウザでのファイル命名規則違反によるエラーを防ぎ、安全なダウンロードを保証しています。
- **URLエンコーディング**: `getGoogleCalendarUrl` 関数では、`URL` オブジェクトと `searchParams.append` を使用しているため、URLパラメータの値は自動的に適切にエンコードされます。これにより、特殊文字を含むタイトルや詳細情報も正しくGoogleカレンダーに渡されます。
- **UTCフォーマットの統一**: `formatToICSDate` 関数は、入力されたISO 8601文字列をUTCとして解釈し、`Z` を付加した形式で出力します。これは、APIとの連携や異なるタイムゾーン間での日付の齟齬を防ぐために重要です。
- **パフォーマンス**: `generateICSContent` で `crypto.randomUUID()` を使用していますが、これはクライアントサイドで実行されるため、パフォーマンスへの影響は限定的です。ICSファイル生成自体も、データ量が膨大でない限り、パフォーマンス上の問題は発生しにくいと考えられます。
```