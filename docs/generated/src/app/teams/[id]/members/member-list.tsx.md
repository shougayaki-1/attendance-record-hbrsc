```markdown
---
source_hash: 76e8f6f2deb9da4d3d09938a0b9dd4f3
---

# src/app/teams/[id]/members/member-list.tsx の解説

## 1. 概要
このファイルは、特定のチームに所属するメンバーの一覧を表示・管理するためのUIコンポーネントです。
メンバーの基本情報、権限、所属グループ、連携状態などを効率的に一覧表示し、詳細編集への導線を設けています。
大量のメンバーデータもスムーズに表示できるよう、仮想スクロール技術を採用しています。

## 2. 設計意図と役割
本コンポーネントは、チーム管理画面におけるメンバーリスト表示の責務を担います。
*   **表示効率の向上**: `react-virtuoso` を使用し、大量のメンバーデータでもスクロール時のパフォーマンス低下を防ぎます。
*   **情報集約**: メンバーの氏名、権限、生年月日、学年、グループ、連携状態といった主要情報を一覧で提供します。
*   **操作性向上**: メンバーの詳細確認・編集への導線、連携コードや招待リンクのコピー機能をUI上に実装します。
*   **UIコンポーネントの活用**: shadcn/ui の `Table`, `Badge`, `Button` などを利用し、一貫性のあるモダンなUIを実現します。
*   **状態管理**: Client Componentとして実装され、ユーザーインタラクション（ボタンクリックなど）に応じた動的な表示や操作を可能にします。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[MemberList コンポーネント] --> B{Props 受信};
    B --> C[groupMap 生成];
    C --> D[TableVirtuoso レンダリング];
    D --> E[fixedHeaderContent];
    D --> F[itemContent];
    F --> G[OptimizedAvatar];
    F --> H[MemberDetailModal];
    F --> I[Badge];
    F --> J[Button];
    F --> K[MemberClaimSheetButton];
    F --> L[copyCode 関数];
    F --> M[copyInviteLink 関数];
    M --> N[toast 表示];
    L --> N;
    F --> O{メンバーが存在しない場合};
    O --> P[空表示メッセージ];

    %% Props
    B -- members, groups, teamName, teamCategory, gradeConfig, fMonth, fDay, onEditMember --> A;

    %% 依存コンポーネント
    G -- Avatar 表示 --> G;
    H -- 詳細モーダル表示 --> H;
    I -- 権限バッジ表示 --> I;
    J -- ボタン操作 --> J;
    K -- 連携シートボタン --> K;
```

## 4. 主要な関数・コンポーネント
*   **`MemberList`**:
    *   役割: チームメンバーの一覧表示と、各種操作（詳細表示、編集、連携コードコピー、招待リンクコピー）を提供するReactコンポーネント。
    *   入出力:
        *   Props: `members` (UnifiedMember[]), `groups` (Group[]), `teamName` (string), `teamCategory` (string), `gradeConfig` (GradeConfig[]), `fMonth` (number), `fDay` (number), `onEditMember` ((member: UnifiedMember) => void)
        *   子コンポーネント: `TableVirtuoso`, `OptimizedAvatar`, `Badge`, `Button`, `MemberDetailModal`, `MemberClaimSheetButton`, `toast`
*   **`TableVirtuoso`**:
    *   役割: 大量のリストデータを効率的に表示するための仮想スクロールコンポーネント。
    *   Props: `style`, `data`, `components`, `fixedHeaderContent`, `itemContent`
*   **`copyCode(code: string)`**:
    *   役割: 連携コードをクリップボードにコピーし、成功メッセージを表示する関数。
    *   引数: `code` (string) - コピーするコード
*   **`copyInviteLink(token: string)`**:
    *   役割: 招待リンクを生成してクリップボードにコピーし、成功メッセージを表示する関数。
    *   引数: `token` (string) - 招待トークン
*   **`fixedHeaderContent()`**:
    *   役割: `TableVirtuoso` の固定ヘッダー部分（テーブルヘッダー行）を定義する関数。
    *   出力: `TableRow` コンポーネント（ヘッダーセル群）
*   **`itemContent(index, m)`**:
    *   役割: `TableVirtuoso` の各行（メンバー）のコンテンツを定義する関数。
    *   引数: `index` (number) - アイテムのインデックス, `m` (UnifiedMember) - メンバーデータ
    *   出力: 各メンバーの情報を表示する `TableCell` の配列

## 5. データモデル・依存関係
*   **利用しているSupabaseテーブル**:
    *   `groups`: グループ名を取得するために使用 (`groupMap` 生成時)。
*   **インポートしている主要ライブラリ**:
    *   `react`: UIコンポーネントの構築。
    *   `react-virtuoso`: 仮想スクロールによるパフォーマンス最適化。
    *   `lucide-react`: アイコン描画。
    *   `sonner`: トースト通知表示。
    *   `@/types/app` (UnifiedMember): メンバーデータの型定義。
    *   `@/types/supabase` (Database): Supabaseの型定義（`groups` テーブル）。
    *   `@/components/*`: 汎用UIコンポーネント（Avatar, Badge, Button, Modal, SheetButton）。
    *   `@/lib/grade-logic`: 学年計算ロジック (`getGradeLabel`)。
    *   `@/lib/constants`: 定数 (`TEAM_CATEGORY`)。
    *   `@/lib/utils`: ユーティリティ関数 (`cn`)。
*   **依存している環境変数**:
    *   `window.location.origin`: 招待リンク生成時に使用。

## 6. セキュリティ・パフォーマンス上の注意点
*   **パフォーマンス**:
    *   `react-virtuoso` により、数千件以上のメンバーリストでもレンダリングパフォーマンスは維持されます。
    *   `OptimizedAvatar` の使用により、画像読み込みのパフォーマンスも考慮されています。
*   **セキュリティ**:
    *   `copyCode` および `copyInviteLink` 関数では、機密情報（連携コード、招待トークン）をクリップボードにコピーします。ユーザーが意図しないコピーや、ブラウザのクリップボード操作の仕様に起因するリスクに注意が必要です。
    *   直接的な認証・認可ロジックはこのコンポーネント内には含まれていません。アクセス制御は親コンポーネントまたはAPIレイヤーで適切に行われていることを前提とします。
    *   `MemberClaimSheetButton` は `m.pin` を直接扱います。PINコードの取り扱いは、その後に続く処理（例: Supabase API呼び出し）で安全に行われる必要があります。
*   **UX**:
    *   メンバーが0件の場合の表示（「メンバーが見つかりません」）は、ユーザーに状況を明確に伝えます。
    *   コピー操作時には、`sonner` によるフィードバック（トースト通知）があり、ユーザーは操作の結果を即座に確認できます。
```