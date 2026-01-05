```markdown
---
source_hash: abfe1d56065f61b82a62c4dd7b626b29
---

# global-create-event-dialog.tsx の解説

## 1. 概要
このコンポーネントは、アプリケーション内で新しいイベントを作成するためのダイアログ（モーダルウィンドウ）を表示します。
ユーザーは「イベント作成」ボタンをクリックすることで、イベントの詳細を入力できるフォームにアクセスできます。
イベント作成に必要なチームリソース（グループ、テンプレートなど）は、ダイアログが開かれた際に動的に取得されます。

## 2. 設計意図と役割
このコンポーネントは、アプリケーションのグローバルなUI要素として、どのページからでもアクセス可能なイベント作成機能を提供します。
`next/navigation` の `useParams` を利用して、現在アクティブなチームのコンテキストを把握し、イベント作成フォームに渡すチームリストの優先順位付けに利用します。
`useTransition` を用いることで、リソース取得中のローディング状態をスムーズに表示し、ユーザーエクスペリエンスの向上を図っています。
`Dialog` コンポーネントは shadcn/ui から提供されており、アクセシビリティに配慮されたUIを提供します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ユーザー] --> B(GlobalCreateEventDialog コンポーネント);
    B --> C{DialogTrigger: イベント作成ボタン};
    C --> D{Dialog: モーダルウィンドウ};
    D -- 開く --> E[useState: open = true];
    E --> F{useEffect: open === true && !isLoaded && teams.length > 0};
    F --> G[useTransition: startTransition];
    G --> H(fetchTeamResources);
    H -- 取得成功 --> I[useState: resources = {...}, isLoaded = true];
    I --> J(CreateEventForm コンポーネント);
    J -- フォーム送信成功 --> K[onSuccess callback];
    K --> L[useState: open = false];
    L --> M[Dialog: 閉じる];

    subgraph データ取得
        H
        I
    end

    subgraph UI コンポーネント
        C
        D
        J
    end
```

## 4. 主要な関数・コンポーネント
- **GlobalCreateEventDialog**:
    - **役割**: イベント作成ダイアログの表示と管理、リソース取得のトリガー、フォームコンポーネントのレンダリング。
    - **Props**:
        - `teams`: `GlobalData['teams']` 型。イベント作成の対象となるチームのリスト。
    - **State**:
        - `open`: `boolean`。ダイアログが開いているかどうか。
        - `isPending`: `boolean`。リソース取得中のトランジション中かどうか。
        - `resources`: `{ groups: any[], eventTemplates: any[], locationTemplates: any[], descTemplates: any[] }`。取得したチームリソース。
        - `isLoaded`: `boolean`。リソースがロードされたかどうか。
    - **Custom Hooks**:
        - `useState`, `useEffect`, `useTransition` (React)
        - `useParams` (next/navigation)
    - **Child Components**:
        - `Dialog` (shadcn/ui)
        - `Button` (shadcn/ui)
        - `CreateEventForm` (custom)

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: (コードからは直接参照できませんが、`fetchTeamResources` アクションが内部で利用していると推測されます)
    - `groups`
    - `event_templates`
    - `location_templates`
    - `description_templates`
- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useEffect`, `useTransition`
    - `next/navigation`: `useParams`
    - `@/components/ui/dialog`: `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogTrigger`, `DialogDescription`
    - `@/components/ui/button`: `Button`
    - `lucide-react`: `Plus`, `CalendarPlus`, `Loader2`
    - `@/components/create-event-form`: `CreateEventForm`
    - `@/types/app`: `GlobalData`
    - `@/actions/common-actions`: `fetchTeamResources`
- **依存している環境変数**: (コードからは直接参照できませんが、`fetchTeamResources` アクションが利用している可能性があります)

## 6. セキュリティ・パフォーマンス上の注意点
- **データ取得の最適化**:
    - `useEffect` 内で `open` と `isLoaded` の状態をチェックし、ダイアログが開かれてかつリソースがまだロードされていない場合にのみ `fetchTeamResources` を実行することで、不要なAPIリクエストを防いでいます。
    - `useTransition` を使用することで、リソース取得中のUIブロックを防ぎ、ローディング表示をスムーズに行っています。
- **フォームのキーリセット**:
    - `formKey` を `open` 状態と `contextTeamId` に基づいて生成しています。これにより、ダイアログが開閉される際や、コンテキストチームが変更された際に `CreateEventForm` が再マウントされ、フォームの状態がリセットされるようになっています。これは、古いデータでフォームが初期化されるのを防ぐために有効です。
- **チームリストの順序**:
    - `contextTeamId` が存在する場合、そのチームをリストの先頭に配置してから `CreateEventForm` に渡しています。これは、現在のコンテキストに合致するチームを優先して表示するためのUI/UX上の配慮です。
- **バリデーション**:
    - イベント作成フォーム自体のバリデーションロジックは、`CreateEventForm` コンポーネントに委譲されています。このコンポーネント内で、必須項目のチェックやデータ形式の検証を適切に行う必要があります。
- **クライアントサイドレンダリング**:
    - `"use client";` ディレクティブにより、このコンポーネントはクライアントサイドでのみ実行されます。React Hooks (`useState`, `useEffect`, `useTransition`) の使用や、`useParams` のようなクライアントサイドナビゲーションAPIへのアクセスが可能になっています。
```