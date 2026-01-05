```markdown
---
source_hash: 40a756a8bcb2dce6da96071bf0fcb54b
---

# src/app/teams/[id]/settings/general-settings.tsx の解説

## 1. 概要
このコンポーネントは、特定のチームの基本設定（ロゴ、名称、年度更新基準日、学年設定、イベント種別）を編集・管理するためのUIを提供します。また、チームオーナーのみが実行できるオーナー権限の譲渡やチーム削除機能も提供します。

## 2. 設計意図と役割
このコンポーネントは、Next.jsのApp Router環境下で、チーム管理画面における「一般設定」セクションのフロントエンドロジックとUIを担当します。

-   **UI/UX**: ユーザーが直感的にチーム設定を変更できるように、UIライブラリ(shadcn/ui)を活用し、カード形式で情報を整理しています。
-   **状態管理**: `useState` フックを用いて、フォーム入力値、ローディング状態、エラーメッセージなどを管理しています。
-   **サーバーアクション連携**: フォーム送信やボタンクリック時のデータ操作は、`updateTeamConfig`、`transferTeamOwnership`、`deleteTeam` といったサーバーアクションを呼び出すことで、API通信とバックエンド処理を分離しています。
-   **動的UI**: チームのカテゴリに応じて、学年設定や卒業・進級整理のセクションを表示/非表示するように設計されています。
-   **認証・認可**: `userRole` プロパティに基づいて、オーナーのみにアクセスが許可される機能（オーナー譲渡、チーム削除）を制御しています。
-   **型安全性**: TypeScriptの型ガード(`isStringArray`, `safeParseGradeConfig`)や、`GradeConfig` 型を用いることで、データの整合性を保っています。

### 使用技術スタック
-   **React**: コンポーネントベースのUI構築
-   **Next.js (App Router)**: サーバーアクション、ルーティング、クライアントコンポーネント
-   **shadcn/ui**: UIコンポーネントライブラリ (React Aria, Tailwind CSS ベース)
-   **Lucide React**: アイコンライブラリ
-   **Sonner**: トースト通知ライブラリ
-   **TypeScript**: 型安全性
-   **Zod (推測)**: サーバーアクションにおけるバリデーション（コードからは直接見えないが、`fieldErrors` の形式から推測）

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[GeneralSettings Component] --> B{Props: team, userRole, staffCandidates};
    B --> C[State: logoUrl, isTransferring, isDeleting, selectedNewOwner, errors, gradeConfig, baseAge];
    B --> D[Derived State: isOwner, currentFY];

    subgraph Form Section
    E[Form: handleUpdateConfig] --> F[ImageUpload for logoUrl];
    E --> G[Input for team name];
    E --> H{School Category Specific};
        H --> I[Select for fiscal_year_start_month];
        H --> J[Select for fiscal_year_start_day];
        H --> K[GradeConfigEditor];
        K --> L[Input for base_graduation_age];
    E --> M[Textarea for event_type_config];
    E -- Server Action --> N[updateTeamConfig];
    N -- Response --> O{Update UI/Show Toast};
        O --> P[Set Errors or Show Success Toast];
    end

    subgraph Archive Section (School Category)
    Q[ArchiveMembersDialog] --> R{Team ID};
    end

    subgraph Owner Actions (isOwner)
    S[Select for new owner] --> T[useState: selectedNewOwner];
    U[Button: handleTransfer] -- Server Action --> V[transferTeamOwnership];
    V -- Response --> W{Transfer UI/Show Toast};
        W --> X[Set isTransferring or Show Success Toast & Router Refresh];
    end

    subgraph Danger Zone (isOwner)
    Y[Button: handleDeleteTeam] -- Server Action --> Z[deleteTeam];
    Z -- Response --> AA{Delete UI/Show Toast};
        AA --> AB[Set isDeleting or Show Success Toast & Navigate Home];
    end

    C -- Used by --> F;
    C -- Used by --> G;
    C -- Used by --> I;
    C -- Used by --> J;
    C -- Used by --> K;
    C -- Used by --> L;
    C -- Used by --> M;
    C -- Used by --> S;
    C -- Used by --> U;
    C -- Used by --> Y;

    B -- Used by --> Q;
    B -- Used by --> S;
```

## 4. 主要な関数・コンポーネント

-   **`GeneralSettings({ team, userRole, staffCandidates }: Props)`**:
    -   **役割**: チームの一般設定画面全体をレンダリングするメインコンポーネント。
    -   **入出力**:
        -   **入力**: `team` (チーム情報), `userRole` (現在のユーザーの役割), `staffCandidates` (オーナー譲渡候補者リスト)。
        -   **出力**: React Element (設定フォーム、オーナー譲渡、削除ボタンなどを含むUI)。
        -   **内部状態**: フォーム入力値、ローディング状態、エラー状態、学年設定の状態などを管理。
        -   **イベントハンドラ**: `handleUpdateConfig`, `handleTransfer`, `handleDeleteTeam` を定義・実行。
-   **`useState` (各state変数)**:
    -   **役割**: コンポーネントのローカル状態（ロゴURL, ローディングフラグ, 選択されたオーナー, エラーメッセージ, 学年設定データ, 基本卒業年齢）を管理。
-   **`useRouter()`**:
    -   **役割**: `router.refresh()` や `router.push()` を使用して、クライアントサイドでのナビゲーションやキャッシュの更新を行う。
-   **`handleUpdateConfig(formData: FormData)`**:
    -   **役割**: 基本設定フォームの送信を処理。`formData` に `gradeConfig` と `base_graduation_age` を追加し、`updateTeamConfig` サーバーアクションを呼び出す。
    -   **入出力**:
        -   **入力**: `FormData` オブジェクト。
        -   **出力**: `updateTeamConfig` サーバーアクションのレスポンスに基づき、エラー表示または成功トーストを表示。
-   **`handleTransfer()`**:
    -   **役割**: オーナー権限の譲渡処理。確認ダイアログを表示後、`transferTeamOwnership` サーバーアクションを呼び出す。
    -   **入出力**:
        -   **入力**: `selectedNewOwner` (譲渡先オーナーID)。
        -   **出力**: サーバーアクションのレスポンスに基づき、エラー表示または成功トーストを表示し、必要に応じてページをリロード。
-   **`handleDeleteTeam()`**:
    -   **役割**: チーム削除処理。確認ダイアログを表示後、`deleteTeam` サーバーアクションを呼び出す。
    -   **入出力**:
        -   **入力**: なし。
        -   **出力**: サーバーアクションのレスポンスに基づき、エラー表示または成功トーストを表示し、ホーム画面にリダイレクト。
-   **`ImageUpload`**:
    -   **役割**: チームロゴのアップロードおよびプレビュー機能を提供するカスタムコンポーネント。
    -   **入出力**: `currentUrl` (現在のロゴURL), `onUploadComplete` (アップロード完了時のコールバック)。
-   **`GradeConfigEditor`**:
    -   **役割**: 学年設定（GradeConfig）の編集UIを提供するカスタムコンポーネント。
    -   **入出力**: `initialConfig`, `baseAge`, `currentFY` を受け取り、`onChange` および `onChangeBaseAge` コールバックで外部に状態変化を通知。
-   **`ArchiveMembersDialog`**:
    -   **役割**: 卒業・進級メンバーをアーカイブするためのダイアログUIを提供するカスタムコンポーネント。
    -   **入出力**: `teamId` を受け取る。
-   **`Card`, `CardContent`, `CardHeader`, `CardTitle`, `CardDescription`, `CardFooter` (shadcn/ui)**:
    -   **役割**: UI要素を構造化し、視覚的にグループ化するためのコンテナコンポーネント。
-   **`Input`, `Label`, `Textarea`, `Select`, `Button`, `Separator` (shadcn/ui)**:
    -   **役割**: 標準的なフォーム入力、ラベル、ボタン、区切り線などのUIコンポーネント。

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル (推測)**:
    -   `teams`: チームの基本情報 (id, name, logo_url, category, fiscal_year_start_month, fiscal_year_start_day, grade_config, base_graduation_age)。
    -   `profiles` または `users`: スタッフ候補者の情報 (id, name)。（`staffCandidates` の型から推測）
-   **インポートしている主要ライブラリ**:
    -   `react`: `useState`
    -   `next/navigation`: `useRouter`
    -   `lucide-react`: アイコン (`CalendarClock`, `FileText`, `GraduationCap`, `Loader2`, `UserCheck`, `Trash2`, `Library`)
    -   `sonner`: `toast` (通知)
    -   `@/components/ui/*`: shadcn/ui コンポーネント
    -   `@/actions/team-actions`: サーバーアクション (`updateTeamConfig`, `transferTeamOwnership`, `deleteTeam`)
    -   `@/lib/constants`: 定数 (`ROLES`, `TEAM_CATEGORY`)
    -   `@/lib/utils`: ユーティリティ関数 (`cn`)
    -   `@/lib/type-guards`: 型ガード関数 (`isStringArray`, `safeParseGradeConfig`)
    -   `@/lib/grade-logic`: 学年ロジック (`GradeConfig`, `getCurrentFiscalYear`)
-   **依存している環境変数**:
    -   明示的にコード内で参照されている環境変数はありませんが、サーバーアクション (`@/actions/team-actions`) がSupabaseクライアントなどを初期化するために、環境変数 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` など) に依存している可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点

-   **セキュリティ**:
    -   **オーナー権限の保護**: オーナー権限の譲渡 (`transferTeamOwnership`) およびチーム削除 (`deleteTeam`) は `isOwner` フラグで制御されており、オーナーのみが実行可能です。サーバーアクション側でも同様の権限チェックが必須です。
    -   **入力バリデーション**: フォーム入力値 (`name`, `fiscal_year_start_month`, etc.) は、サーバーアクション側 (`@/actions/team-actions`) で厳密なバリデーションが必要です。`errors` や `fieldErrors` の構造は、サーバーサイドでのバリデーションエラーをフロントエンドに返す一般的なパターンです。
    -   **XSS対策**: `defaultValue` や `children` に外部からの入力値を直接渡す場合は、サニタイズ処理を検討する必要があります。ただし、shadcn/uiなどのコンポーネントは一般的に安全ですが、カスタム実装部分に注意が必要です。
    -   **CSRF対策**: フォーム送信にはCSRFトークンの利用を検討することが推奨されます。（Next.jsのサーバーアクションでは、デフォルトでCSRF保護が有効になっている場合がありますが、確認が必要です）。
-   **パフォーマンス**:
    -   **クライアントサイドレンダリング**: `use client` ディレクティブが付与されているため、このコンポーネントはクライアントサイドでレンダリングされます。初回ロード時のJavaScriptバンドルサイズに注意が必要です。
    -   **`router.refresh()`**: オーナー譲渡後に `router.refresh()` を呼び出していますが、これはサーバーコンポーネントのデータを再取得するため、ページ全体または関連部分の再レンダリングをトリガーします。頻繁な使用はパフォーマンスに影響を与える可能性があります。
    -   **`ImageUpload`**: 画像アップロード処理は非同期で行われますが、アップロード完了までのUIフィードバック（ローディングスピナーなど）を適切に提供することがユーザー体験向上のために重要です。
    -   **`GradeConfigEditor`**: 学年設定が複雑な場合、このエディタコンポーネント自体のレンダリングパフォーマンスや、状態更新時の再レンダリングコストに注意が必要です。
    -   **`cn` Utility**: `cn` 関数はTailwind CSSクラス名の結合に使われており、レンダリングパフォーマンスへの影響は軽微です。
```