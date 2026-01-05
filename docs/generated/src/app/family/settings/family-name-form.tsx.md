```markdown
---
source_hash: de2ba8a5d40f1bd14b8a1eb20ed317c9
---

# family-name-form.tsx の解説

## 1. 概要
このコンポーネントは、家族の名前を編集・保存するためのフォームを提供します。
ユーザーは家族の名前を入力し、保存ボタンを押すことで更新できます。
エラーメッセージやローディング状態も適切に表示され、ユーザー体験を向上させます。

## 2. 設計意図と役割
このコンポーネントは、Next.js App Router環境下で、家族設定画面の一部として配置されることを想定しています。
- **UIコンポーネント**: React Server Components (RSC) を利用するApp Routerの思想に基づき、クライアントサイドでのインタラクションを担当します。
- **フォーム処理**: サーバーアクション (`updateFamilyNameAction`) を呼び出し、非同期で家族名の更新を行います。
- **状態管理**: `useState` を使用して、フォーム送信中のローディング状態 (`isSubmitting`) と、サーバーからのエラーメッセージ (`errors`) を管理します。
- **UX向上**: Optimistic UIは実装していませんが、ローディング表示と成功・失敗時のトースト通知により、ユーザーに操作結果を即座にフィードバックします。入力バリデーションエラーがある場合、保存ボタンを押しても即座に「保存しました」と表示せず、サーバーからのレスポンスを待ってからフィードバックすることで、誤った状態表示を防ぎます。
- **UIライブラリ**: Shadcn/uiのコンポーネント（`CardContent`, `CardFooter`, `Button`, `Input`, `Label`）と、`clsx` (cn) によるクラス名の連結、`lucide-react` によるアイコンを使用しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[FamilyNameForm コンポーネント] --> B{props: familyId, initialName};
    B --> C[useState: errors];
    B --> D[useState: isSubmitting];
    A --> E[form.action: handleSubmit];
    E --> F[setIsSubmitting(true)];
    E --> G[setErrors({})];
    E --> H{try...catch};
    H -- success --> I[updateFamilyNameAction(formData)];
    I -- res.error or res.fieldErrors --> J{if error};
    J -- res.fieldErrors --> K[setErrors(res.fieldErrors)];
    J -- res.error --> L[toast.error(res.error)];
    J -- no error --> M[toast.success("家族名を更新しました")];
    H -- catch --> N[toast.error("更新に失敗しました")];
    H -- finally --> O[setIsSubmitting(false)];
    A --> P[return JSX: form];
    P --> Q[input type="hidden" name="familyId"];
    P --> R[Input name="name" defaultValue={initialName}];
    P --> S[Button type="submit" disabled={isSubmitting}];
    S --> T{isSubmitting ? Loader2 : "保存する"};
```

## 4. 主要な関数・コンポーネント

- **`FamilyNameForm`**:
    - 役割: 家族名を編集・保存するためのReactクライアントコンポーネント。
    - 入力: `familyId` (string), `initialName` (string)
    - 出力: 家族名編集フォームのUI。
- **`useState<Record<string, string[]>>` (errors)**:
    - 役割: サーバーアクションから返されるフィールドごとのエラーメッセージを管理します。キーはフィールド名、値はエラーメッセージの配列です。
- **`useState<boolean>` (isSubmitting)**:
    - 役割: フォーム送信中であることを示し、UI（ボタンの無効化、ローディングスピナー表示）を制御します。
- **`handleSubmit`**:
    - 役割: フォームの送信を処理する非同期関数。
    - 入力: `FormData` オブジェクト (form.actionから自動的に渡される)。
    - 処理:
        1. `isSubmitting` を `true` に設定し、ローディング状態を開始。
        2. 以前のエラーをクリア。
        3. `updateFamilyNameAction` を呼び出し、フォームデータを送信。
        4. `updateFamilyNameAction` の結果に応じて、エラー表示または成功トーストを表示。
        5. 最終的に `isSubmitting` を `false` に戻す。
- **`updateFamilyNameAction`**:
    - 役割: サーバーサイドで家族名の更新ロジックを実行するサーバーアクション。
    - 入力: `FormData` オブジェクト (`familyId`, `name` を含む)。
    - 出力: `{ error?: string, fieldErrors?: Record<string, string[]> }` の形式のレスポンスオブジェクト。
- **`Button` (Shadcn/ui)**:
    - 役割: 保存ボタン。クリックするとフォームが送信されます。`isSubmitting` が `true` の場合は無効化されます。
- **`Input` (Shadcn/ui)**:
    - 役割: 家族名を入力するテキストフィールド。`initialName` で初期値が設定され、`isSubmitting` が `true` の場合は無効化されます。
- **`Label` (Shadcn/ui)**:
    - 役割: 入力フィールドのラベルを表示します。
- **`FormError`**:
    - 役割: `errors.name` から渡されたエラーメッセージ配列を表示します。
- **`toast` (Sonner)**:
    - 役割: ユーザーへのフィードバック（成功・失敗メッセージ）をトースト形式で表示します。
- **`Loader2` (lucide-react)**:
    - 役割: フォーム送信中のローディングスピナーアイコン。
- **`cn` (lib/utils)**:
    - 役割: Tailwind CSSのクラス名を効率的に結合するために使用されます。`errors.name` が存在する場合、`border-red-300` を追加します。

## 5. データモデル・依存関係

- **利用しているSupabaseテーブル**:
    - このコード自体は直接Supabaseテーブルにアクセスしません。
    - `updateFamilyNameAction` の内部でSupabaseクライアントを使用して、`families` テーブルなどのデータ操作が行われることが想定されます。
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築
    - `next/actions`: サーバーアクションの利用
    - `@/components/ui/*`: Shadcn/uiのUIコンポーネント
    - `sonner`: トースト通知ライブラリ
    - `lucide-react`: アイコンライブラリ
    - `clsx`: クラス名結合ユーティリティ (`lib/utils`)
- **依存している環境変数**:
    - このコンポーネント自体は直接環境変数を参照しませんが、`updateFamilyNameAction` の実行にはSupabaseの接続情報などが環境変数として設定されている必要があります（例: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`）。

## 6. セキュリティ・パフォーマンス上の注意点

- **セキュリティ**:
    - **サーバーアクションの利用**: `updateFamilyNameAction` はサーバーサイドで実行されるため、クライアントサイドのコードでの直接的なデータ操作を防ぎ、セキュリティを向上させます。
    - **入力バリデーション**: `updateFamilyNameAction` 内で、受け取った `formData` に対する入力バリデーション（文字数、形式など）を実装することが不可欠です。このコンポーネントでは、サーバーからの `fieldErrors` を受け取ってUIに反映しています。
    - **認証・認可**: `updateFamilyNameAction` 内で、現在のユーザーが指定された `familyId` の家族情報を更新する権限があるかどうかのチェックを実装する必要があります。
- **パフォーマンス**:
    - **ローディング状態**: `isSubmitting` フラグによるUIの無効化とローディングスピナー表示は、ユーザーに操作が進行中であることを伝え、複数回クリックされることを防ぎます。
    - **状態管理の最適化**: `useState` でのローカルな状態管理は、このコンポーネントのスコープにおいては適切です。より広範囲な状態管理が必要な場合は、Context APIや Zustand などのライブラリの導入を検討します。
    - **サーバーアクションの効率化**: `updateFamilyNameAction` 内のデータベース操作は、N+1問題などを回避し、効率的に実装されていることが望ましいです。
    - **バンドルサイズ**: `lucide-react` や `sonner` など、個別のコンポーネントをインポートすることで、バンドルサイズを最小限に抑える工夫がされています。
```