```markdown
---
source_hash: 54f857cdfc4a740aa7a6a2ebc4b4de5f
---

# src/app/teams/[id]/members/role-dialog.tsx の解説

## 1. 概要
このコンポーネントは、チームメンバーの役割（管理者、運営、コーチ）を変更するためのモーダルダイアログを提供します。ユーザーの役割を変更したり、チームから削除したりする機能が含まれています。

## 2. 設計意図と役割
このコンポーネントは、チーム管理画面におけるユーザー権限管理のUI層を担います。
- **UIコンポーネント**: React Server Components (RSC) から呼び出され、ユーザーインタラクションを担います。
- **状態管理**: `open` プロパティと `onOpenChange` コールバックにより、外部からのダイアログ開閉状態の制御と、閉じる際の通知を行います。
- **サーバーアクション連携**: `updateUserRole` サーバーアクションを呼び出し、役割の更新とチームからの削除処理を実行します。
- **UIライブラリ**: Shadcn/ui の Dialog、Button、Label コンポーネントを使用して、一貫性のあるUIを提供します。
- **状態管理ライブラリ**: `sonner` を使用して、ユーザーへのフィードバック（成功・エラーメッセージ）を通知します。
- **型定義**: `Database` 型 (Supabase) および `TeamUser` 型 (ローカル定義) を使用し、データの型安全性を確保します。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[RoleDialog コンポーネント] --> B{user prop が null か？};
    B -- Yes --> C[null を返却];
    B -- No --> D[Dialog コンポーネント表示];
    D --> E{役割変更ボタンクリック};
    E -- Admin --> F[handleUpdate(ROLES.ADMIN) 実行];
    E -- Manager --> G[handleUpdate(ROLES.MANAGER) 実行];
    E -- Coach --> H[handleUpdate(ROLES.COACH) 実行];
    F --> I[updateUserRole サーバーアクション呼び出し];
    G --> I;
    H --> I;
    I -- 成功 --> J[toast.success 表示];
    I -- 成功 --> K[onOpenChange(false) 呼び出し];
    J --> K;
    I -- エラー --> L[toast.error 表示];
    L --> D;

    D --> M{スタッフから削除ボタンクリック};
    M --> N[confirm ダイアログ表示];
    N -- OK --> O[handleDelete 実行];
    O --> P[updateUserRole(teamId, user.id, ROLES.GENERAL) 呼び出し];
    P -- 成功 --> Q[onOpenChange(false) 呼び出し];
    P -- エラー --> R[toast.error 表示];
    R --> D;
    N -- Cancel --> D;
```

## 4. 主要な関数・コンポーネント
- **`RoleDialog({ open, onOpenChange, user, teamId }: Props)`**:
    - **役割**: チームメンバーの権限変更ダイアログを表示・管理するReactコンポーネント。
    - **入出力**:
        - `open`: boolean - ダイアログが開いている状態か否か。
        - `onOpenChange`: (open: boolean) => void - ダイアログの開閉状態が変更された際に呼び出されるコールバック関数。
        - `user`: `TeamUser | null` - 権限を変更する対象のユーザー情報。nullの場合は何も表示しない。
        - `teamId`: string - 対象のチームID。
- **`handleUpdate(newRole: AdminRole)`**:
    - **役割**: 新しい役割を指定して、`updateUserRole` サーバーアクションを呼び出す非同期関数。
    - **引数**:
        - `newRole`: `AdminRole` - 設定したい新しい役割（例: `ROLES.ADMIN`）。
    - **処理**:
        1. `updateUserRole(teamId, user.id, newRole)` を呼び出す。
        2. サーバーアクションからのエラーがあれば `toast.error` で表示。
        3. 成功した場合、`toast.success` でメッセージを表示し、`onOpenChange(false)` でダイアログを閉じる。
- **`handleDelete()`**:
    - **役割**: ユーザーをチームから削除する処理を実行する非同期関数。
    - **処理**:
        1. `confirm` ダイアログでユーザーに削除の確認を求める。
        2. 確認が取れた場合、`updateUserRole(teamId, user.id, ROLES.GENERAL)` を呼び出して役割を `GENERAL` に設定（実質的な削除として扱う）。
        3. `onOpenChange(false)` でダイアログを閉じる。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `database.public.Enums.admin_role`: ユーザーの権限を表すEnum型。
- **インポートしている主要ライブラリ**:
    - `@/components/ui/button`: Shadcn/ui のボタンコンポーネント。
    - `@/components/ui/label`: Shadcn/ui のラベルコンポーネント。
    - `@/components/ui/dialog`: Shadcn/ui のダイアログコンポーネント。
    - `@/lib/constants`: `ROLES` 定数（`admin`, `manager`, `coach`, `general` などの役割定義）。
    - `sonner`: 通知（Toast）表示ライブラリ。
    - `@/types/supabase`: Supabase クライアント生成時に型定義されたオブジェクト。`Database` 型を参照。
- **依存している環境変数**:
    - 明示的な環境変数の直接的な依存関係はこのファイルでは確認できませんが、Supabaseクライアントや`updateUserRole`サーバーアクション内で必要とされる可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **サーバーアクションによるバリデーション**: 役割の更新や削除といった機密性の高い操作は、サーバーサイドで実行される `updateUserRole` サーバーアクションで行われます。このサーバーアクション内で、操作を実行するユーザーが権限を持っているかのバリデーションを徹底することが重要です。
- **ユーザー入力のバリデーション**: UI側で直接的なバリデーションは行われていませんが、`updateUserRole` サーバーアクション内で `newRole` の有効性をチェックする必要があります。
- **CSRF対策**: サーバーアクションはデフォルトでCSRF保護が有効ですが、APIエンドポイントとして直接公開しない限り、このコンポーネント自体からの直接的なCSRFリスクは低いです。
- **パフォーマンス**:
    - `user` prop が `null` の場合に `null` を返却することで、不要なレンダリングを防いでいます。
    - ダイアログ内のボタンクリック時にのみ `handleUpdate` や `handleDelete` が実行されるため、パフォーマンスへの影響は限定的です。
    - UIコンポーネントはクライアントサイドでレンダリングされますが、実際のデータ更新はサーバーアクション経由で行われるため、クライアント側での重い処理は回避されています。
```