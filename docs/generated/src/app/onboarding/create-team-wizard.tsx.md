```markdown
---
source_hash: 445ff4a5a81ca31758fd24dddf6eeb0e
---

# src/app/onboarding/create-team-wizard.tsx の解説

## 1. 概要
このコンポーネントは、新しいチームを作成するための複数ステップのウィザードUIを提供します。ユーザーはチームのタイプ、名前、競技種目を選択し、確認を経てチームを作成します。

## 2. 設計意図と役割
`CreateTeamWizard` コンポーネントは、新規チーム作成プロセスを段階的にガイドし、ユーザーエクスペリエンスを向上させることを目的としています。React Server Components (RSC) 環境下でのクライアントサイドインタラクションを考慮し、`"use client"` ディレクティブを用いてクライアントコンポーネントとして実装されています。Next.js のルーティング機能 (`useRouter`) とUIライブラリ (`shadcn/ui`) を活用し、洗練されたUIとスムーズなナビゲーションを実現しています。状態管理には React の `useState` を使用し、フォームデータの管理とステップ遷移を制御しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Start: CreateTeamWizard Component] --> B{Initialize State};
    B --> C[Step 1: Team Category Selection];
    C --> D{User Selects Category};
    D --> E[Update formData.category];
    E --> C;
    C --> F{Click Next};
    F --> G[Step 2: Team Details Input];
    G --> H{User Inputs Team Name & Sport Type};
    H --> I[Update formData.name, formData.sportType];
    I --> G;
    G --> J{Click Next};
    J --> K[Step 3: Confirmation Screen];
    K --> L{Review Team Details};
    L --> M{Click Create Team};
    M --> N[Call createTeam API Action];
    N --> O{API Response};
    O -- Success --> P[Redirect to Team Dashboard];
    O -- Error --> Q[Show Error Toast];
    Q --> G;
    N --> R[Set isSubmitting to false];
    R --> G;
    K --> S{Click Back};
    S --> G;
    G --> T{Click Back};
    T --> C;
```

## 4. 主要な関数・コンポーネント
- **`CreateTeamWizard()`**:
    - **役割**: 新規チーム作成ウィザードのメインコンポーネント。ステップ管理、フォームデータ管理、UIレンダリングを行う。
    - **入出力**:
        - **Props**: なし
        - **State**:
            - `step` (number): 現在のウィザードステップ (1, 2, 3)。
            - `formData` (TeamFormData): フォーム入力値 (`name`, `category`, `sportType`)。
            - `isSubmitting` (boolean): チーム作成処理中のローディング状態。
        - **Actions**:
            - `setStep`: ステップを更新。
            - `setFormData`: フォームデータを更新。
            - `setIsSubmitting`: ローディング状態を更新。
            - `handleSubmit`: チーム作成APIを呼び出す非同期関数。

- **`useState` (React Hook)**:
    - **役割**: コンポーネントのローカル状態 (`step`, `formData`, `isSubmitting`) を管理する。

- **`useRouter` (Next.js Hook)**:
    - **役割**: クライアントサイドでのページ遷移を制御する。チーム作成成功後に `/teams/[teamId]/dashboard` へリダイレクトするために使用。

- **`toast` (Sonner)**:
    - **役割**: ユーザーへのフィードバック（成功・エラーメッセージ）を表示する。`toast.error()` と `toast.success()` を使用。

- **`createTeam` ( "@/actions/team-actions" )**:
    - **役割**: サーバーアクションとして定義された、チーム作成処理を実行する関数。FormDataを受け取り、APIリクエストを送信し、結果を返す。

- **`cn` ( "@/lib/utils" )**:
    - **役割**: Tailwind CSS クラス名を条件付きで結合するためのユーティリティ関数。UI要素の動的なスタイリングに使用。

- **UI Components (shadcn/ui)**:
    - **`Card`**: コンテンツをグループ化するコンテナ。
    - **`CardHeader`, `CardTitle`, `CardContent`, `CardFooter`**: `Card` のセクション。
    - **`Button`**: 操作ボタン。
    - **`Input`**: テキスト入力フィールド。
    - **`Label`**: 入力フィールドのラベル。
    - **`Select`, `SelectTrigger`, `SelectValue`, `SelectItem`, `SelectContent`**: ドロップダウン選択コンポーネント。

- **Icons (lucide-react)**:
    - **`Loader2`**: ローディングスピナー。
    - **`School`, `Users`**: チームカテゴリ選択時のアイコン。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `teams`: チーム情報を保存するテーブル (推測)。
- **インポートしている主要ライブラリ**:
    - `react`: `useState`
    - `next/navigation`: `useRouter`
    - `lucide-react`: アイコンコンポーネント
    - `sonner`: トースト通知
    - `shadcn/ui`: UIコンポーネント (`Card`, `Button`, `Input`, `Label`, `Select` など)
    - `tailwindcss/utils`: `cn` (クラス結合ユーティリティ)
- **依存している環境変数**:
    - なし (直接参照されている環境変数はコード中に見当たらない)
- **依存しているローカルモジュール/アクション**:
    - `@/actions/team-actions`: `createTeam` 関数
    - `@/components/ui/*`: UIコンポーネント
    - `@/lib/utils`: `cn` 関数

## 6. セキュリティ・パフォーマンス上の注意点
- **バリデーション**:
    - チーム名 (`formData.name`) は、ステップ2で入力され、ステップ3に進む際の条件 (`step === 2 && !formData.name`) となっています。しかし、APIアクション `createTeam` 側でのサーバーサイドバリデーションが不可欠です。
    - `category` と `sportType` は、UI上での選択肢が限定されているため、クライアントサイドである程度の型安全性が保たれています。しかし、APIアクション側での厳密なバリデーションも推奨されます。
- **パフォーマンス**:
    - `useRouter` や `useState` はクライアントサイドで動作するため、初期レンダリングのパフォーマンスに影響を与える可能性があります。しかし、このコンポーネントはウィザードUIであり、ユーザーインタラクションが主であるため、許容範囲内と考えられます。
    - `createTeam` アクションはサーバーサイドで実行されるため、APIリクエストのレイテンシがパフォーマンスに影響します。ローディング状態 (`isSubmitting`) を表示することで、ユーザーは待機中であることを認識できます。
    - `cn` ユーティリティの使用は、Tailwind CSS のクラス名を効率的に管理し、冗長なコードを避けるのに役立ちます。
```