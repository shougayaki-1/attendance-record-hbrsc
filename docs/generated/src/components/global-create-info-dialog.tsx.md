```markdown
---
source_hash: b709e3e2f8f68c0f5f8861a84adfd8af
---

# global-create-info-dialog.tsx の解説

## 1. 概要
このコンポーネントは、ユーザーがチームメンバーへお知らせを配信するためのダイアログを提供します。
ダイアログを開くと、お知らせ作成フォームが表示され、チームやテンプレートなどの関連情報を取得してフォームに渡します。

## 2. 設計意図と役割
- **ユーザー体験の向上**: チームメンバーへのお知らせ配信という頻繁に行われる操作を、直感的で分かりやすいUI（ダイアログ）で提供します。
- **データ取得の効率化**: お知らせ作成に必要なチームリソース（グループ、テンプレート）を、ダイアログが開かれた際に非同期かつ必要最低限だけ取得します。これにより、初期ロード時間の短縮と、未利用時のリソース消費を抑えます。
- **状態管理とUI更新**: `useTransition` を使用して、リソース取得中のローディング状態をスムーズにUIに反映させ、ユーザーの待ち時間を分かりやすく伝えます。`key` プロパティによるフォームの再マウントで、ダイアログの状態遷移（開閉）とフォームの初期化を確実に行います。
- **技術スタック**:
    - **React**: コンポーネントベースのUI構築。
    - **Next.js**: クライアントサイドレンダリング (`"use client"`)、ルーティング (`useParams`)。
    - **Shadcn/ui**: ダイアログ、ボタンなどのUIコンポーネント。
    - **Lucide-react**: アイコン（Bell, Loader2）。
    - **Custom Actions (`fetchTeamResources`)**: サーバーサイドでデータを取得し、クライアントに渡すためのAPI。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[GlobalCreateInfoDialog コンポーネント] --> B{DialogTrigger: お知らせ配信 ボタン};
    B -- クリック --> C[Dialog 開く];
    C --> D{useState: open = true};
    D -- open == true --> E[useEffect 実行];
    E --> F{isLoaded == false && teams.length > 0};
    F -- 条件成立 --> G[useTransition 開始];
    G --> H[fetchTeamResources(teamIds) 実行];
    H -- データ取得完了 --> I[setResources(res), setIsLoaded(true)];
    I --> J{isPending == false && isLoaded == true};
    J -- 条件成立 --> K[CreateInfoForm レンダリング];
    K -- props --> L[teams, groups, announcementTemplates, defaultTeamId];
    K -- onSuccess prop --> M[setOpen(false) -> Dialog 閉じる];
    C --> N{Dialog 閉じる};
    N --> D{useState: open = false};
    D -- open == false --> O[formKey 更新];
    F -- 条件不成立 --> P[ローディング表示];
    J -- 条件不成立 --> P[ローディング表示];
    A -- teams.length == 0 --> Q[null (コンポーネント非表示)];
```

## 4. 主要な関数・コンポーネント
- **`GlobalCreateInfoDialog({ teams }: Props)`**:
    - **役割**: お知らせ配信ダイアログのトリガーボタンとダイアログコンテンツ全体を管理するReactコンポーネント。
    - **入出力**:
        - **Props**:
            - `teams`: `GlobalData['teams']` 型。配信対象となりうるチームのリスト。
        - **State**:
            - `open`: ダイアログが開いているかどうかの状態 (`boolean`)。
            - `formKey`: `CreateInfoForm` のキー。`open` 状態や `contextTeamId` に応じて変化し、フォームの再マウントを制御。
            - `isPending`: `useTransition` による非同期処理の待機状態 (`boolean`)。
            - `resources`: 取得したチームリソース（`groups`, `announcementTemplates`）。
            - `isLoaded`: リソースのロード完了状態 (`boolean`)。
        - **Return**: `Dialog` コンポーネント、または `teams` が空の場合は `null`。

- **`DialogTrigger asChild`**:
    - **役割**: ダイアログを開くためのトリガーとなるUI要素。ここでは「お知らせ配信」ボタン。
    - **入出力**:
        - **Children**: `Button` コンポーネント。
            - **Props**: `variant`, `className`, `children` (Bell アイコンとテキスト)。

- **`DialogContent`**:
    - **役割**: ダイアログの本体コンテンツ。ヘッダー、説明、フォームまたはローディング表示を含む。
    - **入出力**:
        - **Children**: `DialogHeader`, ローディング表示 (`Loader2`), `CreateInfoForm`。

- **`DialogHeader`**:
    - **役割**: ダイアログのタイトルと説明部分。
    - **入出力**:
        - **Children**: `DialogTitle`, `DialogDescription`。

- **`DialogTitle`**:
    - **役割**: ダイアログのメインタイトル。「お知らせを配信」。
    - **入出力**:
        - **Children**: アイコン (`Bell`) とテキスト。

- **`DialogDescription`**:
    - **役割**: タイトルの補足説明。「チームメンバーへのお知らせを作成・配信します。」。
    - **入出力**:
        - **Children**: テキスト。

- **`CreateInfoForm`**:
    - **役割**: 実際のお知らせ作成フォームを表示・処理するコンポーネント（別ファイル）。
    - **Props**:
        - `key`: フォームの再マウント制御用。
        - `teams`: 配信対象チームリスト。
        - `groups`: 取得済みのグループリスト。
        - `defaultTeamId`: デフォルトで選択されるチームID。
        - `announcementTemplates`: 取得済みのテンプレートリスト。
        - `onSuccess`: 作成成功時に呼び出されるコールバック関数（ダイアログを閉じるため）。

- **`fetchTeamResources(teamIds)`**:
    - **役割**: 指定されたチームID群に関連するグループやアナウンスメントテンプレートなどのリソースをサーバーサイドから取得する非同期関数（別ファイル）。
    - **入出力**:
        - **Argument**: `teamIds` (`string[]`)。
        - **Return**: 取得したリソースオブジェクト (`{ groups: any[], announcementTemplates: any[] }`) または `null`。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `groups`: お知らせの宛先グループ情報。
    - `announcement_templates`: 事前定義されたお知らせテンプレート。
    - (その他、`teams` テーブルも `props` として渡されるため、関連するテーブル群。)

- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useEffect`, `useTransition`
    - `next/navigation`: `useParams`
    - `@/components/ui/dialog`: `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogTrigger`, `DialogDescription` (Shadcn/ui)
    - `@/components/ui/button`: `Button` (Shadcn/ui)
    - `lucide-react`: `Bell`, `Loader2`
    - `@/components/create-info-form`: `CreateInfoForm` (カスタムコンポーネント)
    - `@/types/app`: `GlobalData` (型定義)
    - `@/actions/common-actions`: `fetchTeamResources` (カスタムアクション)

- **依存している環境変数**:
    - 直接的な環境変数の使用は見られませんが、`fetchTeamResources` が内部でSupabaseクライアントなどを使用している可能性があり、それらの設定に依存します。

## 6. セキュリティ・パフォーマンス上の注意点
- **セキュリティ**:
    - `fetchTeamResources` はサーバーサイドアクションとして実装されていると想定されます。クライアントサイドで直接APIキーなどを扱わないため、安全です。
    - Supabaseなどのバックエンドリソースへのアクセスは、RLS (Row Level Security) を適切に設定し、認証されたユーザーのみがアクセスできるようにしてください。
    - フォーム送信時のバリデーションは `CreateInfoForm` コンポーネント、またはサーバーサイドアクションで徹底してください。
- **パフォーマンス**:
    - **遅延ローディング**: `useEffect` と `useState`、`useTransition` を組み合わせて、ダイアログが開かれた時にのみ必要なリソースを取得しています。これにより、コンポーネントの初期レンダリングパフォーマンスに影響を与えません。
    - **`key` によるフォーム再マウント**: `formKey` を `open` 状態と `contextTeamId` に依存させているため、ダイアログの開閉やコンテキストチームの変更時に `CreateInfoForm` が再マウントされます。これにより、フォームの状態がリセットされ、意図しない動作を防ぐことができます。ただし、過度な再マウントはパフォーマンスに影響を与える可能性もあるため、 `formKey` の設計は慎重に行う必要があります。
    - **`DialogContent` の `max-h-[90vh] overflow-y-auto`**: ダイアログの内容が長くなった場合でも、画面の高さを超えないようにスクロール可能にしています。これにより、UIの崩れを防ぎ、ユーザーがすべてのコンテンツにアクセスできるようにします。
    - **`teams.length === 0` の早期リターン**: 配信対象チームが存在しない場合はコンポーネント自体をレンダリングしないことで、無駄な処理とUI表示を防ぎます。
```