```markdown
source_hash: 1e0aa1a0b9dfcc8fd4a9375059766caf
---

# src/app/teams/[id]/settings/settings-client.tsx の解説

## 1. 概要
このコンポーネントは、チームの設定画面のクライアントサイド部分を担います。
ユーザーは、基本設定、イベントテンプレート、場所、定型文、通知テンプレートといった、
チーム運営に必要な様々な項目をタブ形式で管理・編集できます。
これにより、チーム運営に関わる情報の整理と効率化を図ります。

## 2. 設計意図と役割
このコンポーネントは、Next.jsのApp Routerにおけるクライアントコンポーネントとして、
インタラクティブなUIを提供することを目的としています。
`@radix-ui/react-tabs` を利用してタブ切り替えを実現し、
各タブでは `TemplateTab` コンポーネントを再利用することで、
「イベントテンプレート」「場所」「定型文」「お知らせテンプレート」といった、
CRUD操作を伴うテンプレート管理機能のコード重複を削減しています。
また、`@react-hook/state` による状態管理と、`lucide-react` によるアイコン表示により、
モダンで使いやすいUI/UXを提供します。
バックエンドとの通信は、`actions/template-actions.ts` で定義されたサーバーアクションを介して行われます。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[SettingsClient Component] --> B{State: activeTab};
    B --> C[Tabs Component];
    C -- Renders --> D[TabsList];
    D -- Contains --> E[TabsTrigger];
    E -- onClick --> B;
    C -- Renders --> F[TabsContent];
    F -- Conditionally Rendered based on activeTab --> G[GeneralSettings];
    F -- Conditionally Rendered based on activeTab --> H[TemplateTab];
    H -- Renders --> I[Template Items CRUD UI];
    H -- Calls --> J[Template Actions];
    J --> K[Server Actions (upsert/delete)];
    K --> L[Database Operations];

    subgraph Tabs
        direction LR
        E1[Trigger: General]
        E2[Trigger: Event TPL]
        E3[Trigger: Locations]
        E4[Trigger: Templates]
        E5[Trigger: Info TPL]
    end

    subgraph Tabs Content
        direction TD
        F1[Content: General] --> G;
        F2[Content: Event TPL] --> H;
        F3[Content: Locations] --> H;
        F4[Content: Templates] --> H;
        F5[Content: Info TPL] --> H;
    end

    D --> E1 & E2 & E3 & E4 & E5;
    C --> F1 & F2 & F3 & F4 & F5;
```

## 4. 主要な関数・コンポーネント
- **SettingsClient({ team, eventTemplates, locationTemplates, descTemplates, announcementTemplates, userRole, staffCandidates })**:
    - **役割**: チーム設定画面のメインクライアントコンポーネント。タブUIと各タブの内容をレンダリングする。
    - **入力**:
        - `team`: 現在のチーム情報 (オブジェクト)
        - `eventTemplates`: イベントテンプレートのリスト (配列)
        - `locationTemplates`: 場所テンプレートのリスト (配列)
        - `descTemplates`: 詳細定型文テンプレートのリスト (配列)
        - `announcementTemplates`: お知らせテンプレートのリスト (配列)
        - `userRole`: 現在のユーザーのロール (文字列)
        - `staffCandidates`: スタッフ候補者のリスト (配列)
    - **出力**: チーム設定画面のUI。
    - **内部状態**: `activeTab` (現在アクティブなタブ名、初期値: "general")

- **Tabs, TabsContent, TabsList, TabsTrigger (from "@/components/ui/tabs")**:
    - **役割**: Radix UI製のタブコンポーネント。タブの表示と切り替えロジックを管理する。

- **GeneralSettings({ team, userRole, staffCandidates })**:
    - **役割**: 「基本」タブの内容を表示・管理するコンポーネント。チームの一般設定や、ロールに応じた表示を行う。
    - **入力**: `team`, `userRole`, `staffCandidates`
    - **出力**: 基本設定UI。

- **TemplateTab({ teamId, items, icon, title, itemTitleKey, itemSubtitleKey, onSave, onDelete, fields })**:
    - **役割**: テンプレート（イベント、場所、定型文、お知らせ）のCRUD操作を行う汎用コンポーネント。
    - **入力**:
        - `teamId`: チームID
        - `items`: 管理対象のテンプレートアイテムのリスト
        - `icon`: タブトリガーに表示されるアイコン
        - `title`: タブのタイトル
        - `itemTitleKey`: アイテムのリスト表示におけるタイトルとなるキー
        - `itemSubtitleKey`: アイテムのリスト表示におけるサブタイトルとなるキー
        - `onSave`: アイテム保存時に呼び出されるサーバーアクション関数
        - `onDelete`: アイテム削除時に呼び出されるサーバーアクション関数
        - `fields`: テンプレートの編集フォームのフィールド定義 (name, label, type, options, assistType, assistDataなどを含むオブジェクト配列)
    - **出力**: テンプレート管理UI。

- **upsertLocationTemplate, upsertDescriptionTemplate, deleteLocationTemplate, deleteDescriptionTemplate, upsertAnnouncementTemplate, deleteAnnouncementTemplate, upsertEventTemplate, deleteEventTemplate (from "@/actions/template-actions")**:
    - **役割**: 各テンプレートの作成・更新・削除を行うサーバーアクション。データベース操作を実行する。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`: `SettingsProps` の `team` オブジェクトの基盤。
    - `event_templates`, `location_templates`, `description_templates`, `announcement_templates`: 各テンプレート管理機能の基盤。
- **インポートしている主要ライブラリ**:
    - `react`: Reactの機能 (`useState`)
    - `@radix-ui/react-tabs`: タブUIコンポーネント
    - `lucide-react`: アイコンライブラリ
    - `axios` (間接的に `actions/template-actions.ts` 内で使用される可能性あり)
- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (インポートしている`@/lib/supabase`経由で利用される可能性が高い)

## 6. セキュリティ・パフォーマンス上の注意点
- **認可**: `SettingsClient` コンポーネント自体には直接的な認可ロジックは含まれていませんが、
    `GeneralSettings` コンポーネントや、サーバーアクション (`actions/template-actions.ts`) 内で、
    `userRole` に基づいたアクセス制御や、操作権限のチェックが適切に行われている必要があります。
    例えば、管理者権限を持つユーザーのみが設定変更を許可されるように設計してください。
- **バリデーション**: サーバーアクション (`actions/template-actions.ts`) において、
    入力データのバリデーションを厳密に行う必要があります。特に `fields` で `required: true` と指定されている項目や、
    `type` が指定されている項目（`time`, `select` など）については、不正な入力値がないかサーバーサイドで検証してください。
- **パフォーマンス**:
    - **データ取得**: `SettingsProps` として渡される各テンプレートのリストは、初回レンダリング時にサーバーから取得されます。
      テンプレートの数が多い場合、初期ロードに時間がかかる可能性があります。必要に応じて、ページネーションや無限スクロールの導入を検討してください。
    - **状態管理**: `useState` による状態管理は、このコンポーネントのスコープ内では適切です。
      ただし、アプリケーション全体で共有される状態管理が必要になった場合は、Context APIやZustandなどのライブラリの導入を検討してください。
    - **UIパフォーマンス**:
        - タブメニューの横スクロール (`overflow-x-auto`, `touch-pan-x`) は、タッチデバイスでの操作性を向上させますが、
          多数のタブがある場合にパフォーマンスに影響を与える可能性があります。
        - `w-max`, `min-w-full` の指定は、レイアウトの柔軟性を高めますが、意図しないレイアウト崩れがないか確認が必要です。
- **CSRF対策**: サーバーアクションは、Next.jsのCSRF保護メカニズムによって保護されています。
    フォーム送信など、破壊的な操作を行う際には、この保護が有効になっていることを確認してください。
```