```markdown
---
source_hash: 200ffb9a277cf8404069b1f871a77e34
---

# src/components/create-event-form.tsx の解説

## 1. 概要
このコンポーネントは、スポーツチームなどのイベント作成フォームを提供します。単発イベントだけでなく、繰り返し発生するイベントも一括で作成できます。イベントのタイトル、日時、場所、詳細などを入力し、対象メンバーを選択してイベントを登録します。

## 2. 設計意図と役割
「CreateEventForm」コンポーネントは、ユーザーがイベント情報を入力し、その情報を基にイベントを作成・登録するUIを提供する責務を担います。
Next.jsのServer Actions(`@/actions/event-actions`)と連携し、クライアントサイドでのフォーム操作とサーバーサイドでのデータ永続化を分離しています。
UIライブラリとしてShadcn UIを利用し、モダンでアクセシブルなUIコンポーネントを提供しています。
状態管理にはReactの`useState`と`useEffect`を使用し、フォームの状態変化や連携するUI要素（日付、チーム選択など）の同期を行っています。
繰り返しイベント作成機能や、イベントテンプレート、場所・詳細テンプレートの適用機能により、ユーザーの入力負荷を軽減し、効率的なイベント作成を支援します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[ユーザー] --> B(CreateEventForm コンポーネント);
    B --> C{フォーム入力};
    C --> D{イベントタイプ判定};
    D -- 単発イベント --> E[createEvent Server Action];
    D -- 繰り返しイベント --> F[createRecurringEvents Server Action];
    E --> G{DB登録・結果返却};
    F --> G;
    G --> H{UI更新・リダイレクト};
    H --> B;

    subgraph Client Side
        B -- State Management --> I[useState, useEffect];
        B -- UI Components --> J[Shadcn UI, Next/Link];
        B -- Optimistic UI --> K[window.dispatchEvent];
    end

    subgraph Server Actions
        E -- Data Validation & DB --> L[Event Actions];
        F -- Data Validation & DB --> L;
    end

    subgraph Data Models
        M[GlobalData Types];
        N[EventWithMyAttendance Type];
    end

    I --> J;
    K --> M;
    L --> N;
```

## 4. 主要な関数・コンポーネント
- **`CreateEventForm({ teams, groups, eventTemplates, locationTemplates, descTemplates, onSuccess })`**:
    - 役割: イベント作成フォームのメインコンポーネント。チーム、グループ、テンプレートなどの初期データをpropsとして受け取る。
    - 入力:
        - `teams`: `GlobalData['teams']` - チームリスト
        - `groups`: `GlobalData['groups']` - グループリスト
        - `eventTemplates`: `GlobalData['eventTemplates']` - イベントテンプレートリスト
        - `locationTemplates`: `GlobalData['locationTemplates']` - 場所テンプレートリスト
        - `descTemplates`: `GlobalData['descTemplates']` - 詳細テンプレートリスト
        - `onSuccess`: `() => void` - イベント作成成功時に呼び出されるコールバック関数
    - 出力: JSX (イベント作成フォームUI)
- **`useState`**:
    - `isRecurring`: 繰り返しイベントモードかどうかを管理 (boolean)
    - `selectedTeamId`: 現在選択されているチームのID (string)
    - `date`: イベントの日付 (Date | undefined)
    - `isSubmitting`: フォーム送信中かどうかを管理 (boolean)
    - `targetType`: 対象メンバーの指定方法 ("all" or "select")
    - `selectedGroupIds`: 対象として選択されたグループIDのリスト (string[])
    - `errors`: フォームバリデーションエラーの記録 (Record<string, string[]>)
    - `formData`: フォームの各入力フィールドの状態を管理するオブジェクト (object)
- **`useEffect`**:
    - `selectedTeamId` の変更時に、フォームの `eventType` や `selectedGroupIds` をリセット・更新する。
    - `date` や `formData.eventType` の変更時に、単発イベントのタイトルを自動生成する。
- **`applyEventTemplate(templateId)`**:
    - 役割: 選択されたイベントテンプレートの内容をフォームに適用する。
    - 入力: `templateId` (string)
    - 処理: テンプレートを検索し、`formData` を更新。テンプレートに `target_weekday` が設定されている場合は日付も更新。
- **`insertDescription(content)`**:
    - 役割: 詳細テンプレートの内容を `formData.description` に追記する。
    - 入力: `content` (string)
- **`dispatchOptimisticEvent(tempId)`**:
    - 役割: 単発イベント作成時、サーバーからの応答前にUI上に一時的なイベント表示を行う。
    - 入力: `tempId` (string) - 一時的なイベントID
    - 処理: `OPTIMISTIC_EVENT_ADD` カスタムイベントを発火。
- **`dispatchRollback(tempId)`**:
    - 役割: 単発イベント作成時にエラーが発生した場合、一時的に追加されたイベントをUIから削除する。
    - 入力: `tempId` (string) - 一時的なイベントID
    - 処理: `OPTIMISTIC_EVENT_REMOVE` カスタムイベントを発火。
- **`handleSubmit(e)`**:
    - 役割: フォーム送信時の処理を行う。バリデーション、FormData生成、Server Actionの呼び出し、結果のトースト表示、UI更新（router.refresh()）、リダイレクトなど。
    - 入力: `e` (React.FormEvent<HTMLFormElement>) - フォームイベントオブジェクト
- **`weekDays`**: 曜日選択用のデータ配列。
    - `[{ label: "日", value: 0 }, ...]`

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`
    - `groups`
    - `events` (createEvent, createRecurringEvents により操作)
    - `event_templates`
    - `location_templates`
    - `description_templates`
    - (その他、関連するテーブルへの操作が Server Actions 内で行われる可能性あり)
- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useEffect`
    - `next/navigation`: `useRouter`
    - `date-fns`: 日付フォーマット、操作 (`format`, `addDays`, `getDay`)
    - `lucide-react`: アイコン (`Loader2`, `Plus`, `CalendarClock`, `Repeat`, `Copy`, `MapPin`, `Target`, `X`)
    - `sonner`: トースト通知
    - `@radix-ui/react-select`, `@radix-ui/react-switch`, etc.: Shadcn UIの基盤コンポーネント
    - `@/actions/event-actions`: サーバーアクション (`createEvent`, `createRecurringEvents`)
    - `@/components/ui/*`: Shadcn UIコンポーネント (`Button`, `Input`, `Label`, `Checkbox`, `Select`, `Switch`, `Textarea`, `FormError`)
    - `@/components/group-tree-select`: グループ選択用カスタムコンポーネント
    - `@/lib/utils`: ヘルパー関数 (`cn`)
    - `@/lib/grade-logic`: 学年設定 (`DEFAULT_GRADE_CONFIG`, `GradeConfig`)
    - `@/lib/constants`: 定数 (`TEAM_CATEGORY`)
    - `@/types/app`: アプリケーション全体で使われる型定義 (`GlobalData`, `EventWithMyAttendance`)
- **依存している環境変数**: (明示的にインポートされているものはないが、Server Actions内で利用される可能性あり)

## 6. セキュリティ・パフォーマンス上の注意点
- **バリデーション**:
    - クライアントサイドでの簡易的なバリデーション（必須項目チェックなど）が行われていますが、サーバーサイドでの厳密なバリデーションが `createEvent` および `createRecurringEvents` Server Actions 内で必須です。
    - `FormData` を使用してクライアントからサーバーへデータを送信しており、悪意のあるスクリプトインジェクションを防ぐためのサニタイズ処理がサーバー側で必要です。
- **状態管理**:
    - `formData` の更新は `setFormData(prev => ({ ...prev, ... }))` のように、前の状態を基に更新することで、競合状態を防ぎます。
- **パフォーマンス**:
    - `useRouter` の `router.refresh()` は、サーバーコンポーネントのデータを再取得してUIを更新します。頻繁な呼び出しはパフォーマンスに影響を与える可能性があります。
    - 繰り返しイベント作成 (`createRecurringEvents`) は、一度に多数のレコードを作成する可能性があるため、サーバー側の処理時間やリソース消費に注意が必要です。
    - `Optimistic UI` を使用することで、ユーザーはサーバーの応答を待たずにUI上のフィードバックを得られますが、ロールバック処理 (`dispatchRollback`) がエラー発生時に正しく機能することが重要です。
- **認可**:
    - `selectedTeamId` に基づいて表示される `eventTypes`, `gradeOptions`, `currentGroups` などは、ユーザーが所属するチームや権限によってフィルタリングされるべきですが、このコンポーネント内では提供された`props`をそのまま使用しています。実際の認可ロジックは、これらの`props`を生成する親コンポーネントやAPIエンドポイントで実装される必要があります。
```