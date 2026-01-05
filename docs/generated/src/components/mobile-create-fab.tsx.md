```markdown
source_hash: 4b1e73059b61d70d7e0af42157e02cf9
---

# mobile-create-fab.tsx の解説

## 1. 概要
このコンポーネントは、モバイルデバイスで画面下部に表示されるフローティングアクションボタン（FAB）を提供します。FABをタップすると、イベント作成またはお知らせ配信のメニューが表示され、それぞれの作成フォームへの遷移を可能にします。

## 2. 設計意図と役割
モバイル環境におけるユーザーのクイックアクションを支援するために設計されました。FABは画面の邪魔にならないように配置され、タップ時の操作性を向上させます。

-   **役割**:
    -   モバイルUIにおける「作成」アクションのハブとして機能する。
    -   イベント作成と情報配信という主要な作成タスクへの導線をシンプルに提供する。
    -   遅延読み込み（Lazy Loading）やサーバアクションとの連携により、パフォーマンスとユーザーエクスペリエンスを両立させる。
-   **使用技術**:
    -   **React (Client Components)**: UIのインタラクティブな部分を実装。`"use client"` ディレクティブにより、クライアントサイドでのレンダリングを明示。
    -   **Next.js (Server Actions)**: `fetchTeamResources` 関数は、バックエンドロジック（データベースアクセスなど）を安全に実行するためにServer Actionsを使用。
    -   **Radix UI (Dialog, DropdownMenu)**: アクセシビリティに配慮されたUIコンポーネントを提供。
    -   **Lucide React**: アイコン表示に使用。
    -   **Tailwind CSS**: スタイリングに使用。
    -   **`useTransition`**: データのフェッチや状態遷移中のUIブロックを防ぎ、スムーズなUXを提供。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[MobileCreateFab Component] --> B{Teams Data Available?};
    B -- Yes --> C[Render FAB];
    B -- No --> D[Render Null];
    C --> E[FAB Triggered];
    E --> F{Dropdown Menu};
    F --> G[Select 'Create Event'];
    F --> H[Select 'Post Info'];
    G --> I[Set openEvent = true];
    H --> J[Set openInfo = true];
    I --> K{Dialog 'Create Event' Open};
    J --> L{Dialog 'Post Info' Open};
    K -- True --> M{Data Fetching Needed?};
    L -- True --> M;
    M -- Yes --> N[Fetch Team Resources (Server Action)];
    N --> O[Set Resources & isLoaded = true];
    M -- No --> P[Render CreateEventForm/CreateInfoForm];
    O --> P;
    K -- False --> Q[Dialog Closed];
    L -- False --> Q;
```

## 4. 主要な関数・コンポーネント

-   **`MobileCreateFab({ teams }: Props)`**:
    -   **役割**: モバイルデバイス向けのフローティングアクションボタン（FAB）と、そこから展開されるダイアログコンポーネント群のルート。
    -   **入出力**:
        -   `Props`:
            -   `teams`: `GlobalData['teams']` 型。ユーザーが所属するチームのリスト。このリストが空の場合はコンポーネントはレンダリングされない。
        -   `Return Value`: JSX要素。FAB、ドロップダウンメニュー、およびイベント・お知らせ作成ダイアログ。

-   **`useState(openEvent)`**:
    -   **役割**: イベント作成ダイアログが開いているかどうかを管理する。
    -   **初期値**: `false`

-   **`useState(openInfo)`**:
    -   **役割**: お知らせ配信ダイアログが開いているかどうかを管理する。
    -   **初期値**: `false`

-   **`useState(isPending)`**:
    -   **役割**: `useTransition` によって提供される、非同期処理（データフェッチ）の pending 状態を管理する。
    -   **初期値**: `false`

-   **`useTransition()`**:
    -   **役割**: 非同期処理（`fetchTeamResources`）の実行中にUIの応答性を維持し、ローディング状態を表示するためのフック。`startTransition` 関数を実行することで、UIの更新がノンブロッキングで行われる。

-   **`useState(resources)`**:
    -   **役割**: `fetchTeamResources` から取得した、チーム固有のリソース（グループ、テンプレートなど）を格納する。
    -   **初期値**: `{ groups: [], eventTemplates: [], locationTemplates: [], descTemplates: [], announcementTemplates: [] }`

-   **`useState(isLoaded)`**:
    -   **役割**: リソースデータのフェッチが完了したかどうかを示すフラグ。
    -   **初期値**: `false`

-   **`useEffect`**:
    -   **役割**: いずれかのダイアログが開かれ、かつデータがまだロードされていない場合に、`fetchTeamResources` を実行し、リソースデータを取得する。
    -   **依存配列**: `[anyOpen, isLoaded, teams]`

-   **`fetchTeamResources(teamIds)`**: (import from "@/actions/common-actions")
    -   **役割**: サーバーアクションとして定義された関数。指定されたチームIDに関連するリソース（グループ、イベントテンプレート、場所テンプレート、説明テンプレート、お知らせテンプレート）をデータベースから取得する。
    -   **入出力**:
        -   `Input`: `teamIds`: `string[]`
        -   `Output`: リソースオブジェクト `{ groups: ..., eventTemplates: ..., ... }` または `null` (エラー時)。

-   **`DropdownMenu` / `DropdownMenuItem`**:
    -   **役割**: FABタップ時に表示される、アクション選択のためのドロップダウンメニュー。
    -   **アクション**: 「イベント作成」と「お知らせ配信」の2つのアイテム。

-   **`Dialog` / `DialogContent` / `DialogHeader` / `DialogTitle` / `DialogDescription`**:
    -   **役割**: イベント作成またはお知らせ配信の詳細フォームを表示するためのモーダルダイアログ。
    -   **内容**: 各フォームに対応するタイトル、説明、およびローディング表示または実際のフォームコンポーネント。

-   **`CreateEventForm`**: (import from "@/components/create-event-form")
    -   **役割**: イベント作成フォームを表示・管理するコンポーネント。
    -   **Props**: `teams`, `groups`, `eventTemplates`, `locationTemplates`, `descTemplates`, `onSuccess`

-   **`CreateInfoForm`**: (import from "@/components/create-info-form")
    -   **役割**: お知らせ配信フォームを表示・管理するコンポーネント。
    -   **Props**: `teams`, `groups`, `announcementTemplates`, `onSuccess`

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**: (コードからは直接特定できませんが、`fetchTeamResources` の実装に依存します。一般的には以下が想定されます。)
    -   `teams`: チーム情報
    -   `groups`: チーム内のグループ情報
    -   `event_templates`: イベント作成用のテンプレート
    -   `location_templates`: 場所設定用のテンプレート
    -   `desc_templates`: イベント説明文用のテンプレート
    -   `announcement_templates`: お知らせ作成用のテンプレート

-   **インポートしている主要ライブラリ**:
    -   `react`: `useState`, `useEffect`, `useTransition`
    -   `lucide-react`: `Plus`, `CalendarPlus`, `Bell`, `Loader2` (アイコン)
    -   `@radix-ui/react-dialog`: `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription` (UIコンポーネント)
    -   `@radix-ui/react-dropdown-menu`: `DropdownMenu`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuTrigger` (UIコンポーネント)
    -   `@/components/ui/button`: Custom Button component (likely styled by Tailwind CSS)
    -   `@/components/create-event-form`: Custom Event creation form component
    -   `@/components/create-info-form`: Custom Info posting form component
    -   `@/types/app`: `GlobalData` type definition

-   **依存している環境変数**:
    -   コードからは直接依存する環境変数は見られませんが、`fetchTeamResources` がデータベースに接続する際に、Next.jsの環境変数（例: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` など）を利用している可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点

-   **Server Actionsの利用**: `fetchTeamResources` はServer Actionsとして実装されているため、データベース認証情報などの機密情報はクライアントサイドに漏洩しません。また、DBクエリの実行もサーバーサイドで行われるため、SQLインジェクションなどのリスクが軽減されます。
-   **`useTransition` によるUX向上**: データフェッチ中に`Loader2`コンポーネントが表示され、UIがブロックされないため、ユーザーエクスペリエンスが向上します。
-   **遅延読み込み**: `CreateEventForm` および `CreateInfoForm` は、必要になるまで（ダイアログが開くまで）レンダリングされないように設計されていると想定されます（コードからは直接見えませんが、一般的にそのようなコンポーネント構成が取られます）。これにより、初期ロード時間の短縮に貢献します。
-   **Dialogの`max-h`と`overflow-y-auto`**: ダイアログの内容が画面高さを超えた場合にスクロール可能になっており、モバイルデバイスでの表示崩れや操作性の低下を防ぎます。
-   **`teams.length === 0` のガード**: `teams` プロパティが空またはnullの場合、コンポーネントはレンダリングされず、不要なDOM要素の生成や処理を防ぎます。
```