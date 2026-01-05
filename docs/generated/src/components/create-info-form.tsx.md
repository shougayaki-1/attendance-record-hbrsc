source_hash: 19d69502bf74a7b85deaf07020a06f04
---

# src/components/create-info-form.tsx の解説

## 1. 概要
このコンポーネントは、Webアプリケーション上で「お知らせ」を作成・配信するためのフォームを提供します。
ユーザーは、配信先チーム、タイトル、本文、重要度、配信対象、予約投稿日時などを設定できます。
テンプレートからの読み込みや、条件に応じた絞り込み配信も可能です。

## 2. 設計意図と役割
`CreateInfoForm`コンポーネントは、ユーザーがお知らせを作成・送信するためのエンドポイントとして機能します。
Next.jsのServer Actions (`@/actions/announcement-actions`) と連携し、クライアントサイドでのインタラクティブなフォーム操作と、サーバーサイドでのデータ永続化を分離します。
UIフレームワークとして shadcn/ui を使用しており、洗練されたデザインとアクセシビリティを両立させています。
状態管理にはReactの`useState`フックを使用し、フォームの入力値を管理しています。
また、楽観的更新 (Optimistic Update) により、ユーザー体験の向上を図っています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ユーザー操作: フォーム入力] --> B{入力値バリデーション};
    B -- OK --> C[FormData生成];
    C --> D[Optimistic Update: UI反映];
    D --> E[Server Action呼び出し: createAnnouncement];
    E --> F{APIレスポンス};
    F -- Success --> G[router.refresh() & フォームリセット];
    F -- Error --> H[Rollback: Optimistic Update取消];
    H --> I[エラーメッセージ表示];
    B -- NG --> I;
    E -- Network Error --> H;

    subgraph UI Components
        J[Select: Team] --> K[Select: Template];
        L[RadioGroup: Importance] --> M[Input: Title];
        M --> N[Textarea: Content];
        N --> O[RadioGroup: Target Type];
        O -- select --> P[Checkbox: Grade Year];
        O -- select --> Q[GroupTreeSelect];
        O -- all --> O;
        N --> R[Input: Scheduled At];
        R --> S[Button: Submit];
    end

    J --> State1[selectedTeamId];
    K --> State2[title, content];
    L --> State3[importance];
    M --> State2;
    N --> State2;
    O --> State4[targetType];
    P --> State5[selectedGroupIds];
    Q --> State5;
    R --> State6[scheduledAt];
    S --> handleSubmit;
    State1 --> currentTeam;
    State1 --> currentGroups;
    State2 --> optimisticInfo;
    State3 --> optimisticInfo;
    State6 --> optimisticInfo;
    State5 --> optimisticInfo;
    currentTeam --> gradeOptions;
    currentGroups --> GroupTreeSelectProps;

    window.dispatchEvent(OPTIMISTIC_INFO_ADD) --> D;
    window.dispatchEvent(OPTIMISTIC_INFO_REMOVE) --> H;
```

## 4. 主要な関数・コンポーネント
- **`CreateInfoForm({ teams, groups, defaultTeamId, announcementTemplates, onSuccess })`**:
    - **役割**: お知らせ作成フォームのメインコンポーネント。
    - **入出力**:
        - **Props**:
            - `teams`: 配信可能なチームのリスト。
            - `groups`: グループツリー選択のために利用するグループのリスト。
            - `defaultTeamId`: 初期選択されるチームID。
            - `announcementTemplates`: 定型文テンプレートのリスト。
            - `onSuccess`: フォーム送信成功時のコールバック関数。
        - **State**:
            - `isSubmitting`: フォーム送信中フラグ。
            - `errors`: バリデーションエラーメッセージ。
            - `selectedTeamId`: 現在選択されているチームID。
            - `title`: お知らせのタイトル。
            - `content`: お知らせの本文。
            - `scheduledAt`: 予約投稿日時。
            - `importance`: お知らせの重要度 (normal, high)。
            - `targetType`: 配信対象タイプ ("all", "select")。
            - `selectedGroupIds`: 条件指定時に選択されたグループIDのリスト。
        - **Returns**: お知らせ作成フォームUI (React Element)。

- **`handleTemplateSelect(tplId: string)`**:
    - **役割**: 定型文テンプレートが選択された際に、タイトルと本文をフォームにセットする。
    - **入出力**: `tplId`: 選択されたテンプレートのID。

- **`dispatchOptimisticInfo(tempId: string)`**:
    - **役割**: 楽観的更新のために、一時的なお知らせ情報をグローバルイベントとして発行する。
    - **入出力**: `tempId`: 一時的なID。

- **`dispatchRollback(tempId: string)`**:
    - **役割**: 楽観的更新のロールバックのために、一時的なお知らせ情報をグローバルイベントとして発行する。
    - **入出力**: `tempId`: 一時的なID。

- **`handleSubmit(e: React.FormEvent<HTMLFormElement>)`**:
    - **役割**: フォームの送信処理を行う。FormDataの構築、楽観的更新、Server Actionの呼び出し、結果に応じたトースト表示やUI更新を行う。
    - **入出力**: `e`: フォームイベントオブジェクト。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`: チーム情報。`grade_config` カラムの型アサーションが必要。
    - `groups`: グループ情報。
    - `announcements`: お知らせ情報 (Server Action `createAnnouncement` で利用)。

- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネント、状態管理。
    - `next/navigation`: ルーター操作 (`router.refresh()` など)。
    - `lucide-react`: アイコンライブラリ。
    - `sonner`: トースト通知ライブラリ。
    - `@radix-ui/react-select`, `.../ui/*`: shadcn/ui のコンポーネント群 (Select, Input, Label, Button, Card, Textarea, Checkbox, RadioGroup)。
    - `sonner`: トースト通知。
    - `@/lib/utils`: `cn` 関数 (クラス名結合)。
    - `@/types/app`: `GlobalData`, `AnnouncementWithTeam` 型。
    - `@/lib/grade-logic`: `DEFAULT_GRADE_CONFIG` (デフォルトの学年設定)。
    - `@/lib/constants`: `TEAM_CATEGORY` (チームカテゴリ定数)。
    - `@/components/group-tree-select`: グループツリー選択コンポーネント。
    - `@/components/ui/form-error`: フォームエラー表示コンポーネント。
    - `@/actions/announcement-actions`: お知らせ作成のServer Action。

- **依存している環境変数**:
    - 本コード単体で直接依存する環境変数は明記されていませんが、Server Action (`createAnnouncement`) やUIコンポーネントの内部で環境変数を利用している可能性があります（例: APIキー、ドメイン設定など）。

## 6. セキュリティ・パフォーマンス上の注意点
- **バリデーション**:
    - クライアントサイドでの入力値の変更 (title, content, importance, scheduledAt など) は `useState` で管理されており、`handleSubmit` 内で `FormData` としてサーバーに送信される前に、一部 (title, content, teamId, scheduledAt) は `required` 属性や `new Date()` でのチェックが行われます。
    - `createAnnouncement` Server Action 内で、より厳格なサーバーサイドバリデーションが必須です。特に、`scheduledAt` の日時が過去でないか、`targetGradYears` や `targetGroupIds` が有効な値であるかなどをチェックする必要があります。
    - `res.fieldErrors` を適切に処理し、クライアントサイドの `errors` State に反映させることで、ユーザーへのフィードバックを強化できます。

- **楽観的更新 (Optimistic Update)**:
    - `OPTIMISTIC_INFO_ADD` と `OPTIMISTIC_INFO_REMOVE` イベントを介して、UIの即時反映と、サーバーエラー時のロールバックを実現しています。
    - `tempId` の生成方法 (`temp-${Date.now()}`) は、本番環境ではIDの衝突リスクを考慮し、より堅牢な方法（例: UUID生成）を検討すべきです。
    - 楽観的更新されたデータ (`optimisticInfo`) の `created_by` が `"me"` とハードコードされています。これは実際のユーザー情報に置き換える必要があります。

- **パフォーマンス**:
    - `teams` や `groups` のデータが多い場合、初回レンダリング時にパフォーマンスへの影響が考えられます。必要に応じて、ページネーションや仮想スクロールなどの導入を検討してください。
    - `router.refresh()` は、サーバーサイドのキャッシュを無効化するため、多用するとパフォーマンスに影響する可能性があります。
    - `cn` 関数によるクラス名の結合は効率的です。

- **セキュリティ**:
    - `FormData` の使用は、XSS攻撃のリスクを低減させるのに役立ちますが、`title` や `content` の内容に悪意のあるスクリプトが含まれていないか、サーバーサイドでサニタイズ処理を行うことが推奨されます。
    - Server Action (`createAnnouncement`) 内での認証・認可チェックは必須です。ユーザーが不正なリクエストを送信していないかを確認してください。
    - `grade_config` の型アサーション `as unknown as GradeOption[]` は、型安全性の観点から、より堅牢なバリデーションや型変換のロジックを導入すべきです。
    - `teams` や `groups` のデータは、認証されたユーザーがアクセス権を持つもののみを返すように、API層でフィルタリングする必要があります。