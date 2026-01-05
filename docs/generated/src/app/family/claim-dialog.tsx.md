```markdown
---
source_hash: 50e310d8a391b6d2bcb9d7fcfcabd225
---

# src/app/family/claim-dialog.tsx の解説

## 1. 概要
このコンポーネントは、ユーザーが招待コードとPINを入力して、家族やチームにメンバーとして参加するためのダイアログを提供します。QRコードスキャナーによるコード入力にも対応しています。

## 2. 設計意図と役割
ユーザーが招待コードとPINを用いて、既存のチームや家族グループに簡単かつ安全に連携するためのUIを提供することを目的としています。Next.js App Router環境下でのクライアントサイドコンポーネントとして実装されており、`useSearchParams` を用いてURLパラメータからの初期値設定や、`react-hook-form` のような状態管理ライブラリに依存しないシンプルな状態管理（`useState`）を採用しています。`lucide-react` によるアイコン、`@/components/ui/*` によるUIコンポーネント、`sonner` によるトースト通知を活用し、モダンで使いやすいユーザーエクスペリエンスを実現しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ClaimMemberDialog] --> B{Dialog Trigger};
    B --> C[ClaimFormContent];
    C --> D[useState for code, pin, isSubmitting, error];
    C --> E[useSearchParams for defaultCode, defaultPin];
    C --> F[Input components for code and pin];
    F --> G[QrScannerDialog];
    G -- onScan --> C;
    F -- onChange --> C;
    C -- onClick --> H[handleAction];
    H --> I{Validate code and pin};
    I -- Valid --> J[acceptMemberInviteByCode];
    J -- Success --> K[toast.success];
    J -- Failure --> L[toast.error];
    I -- Invalid --> M[setError];
    J --> N[onSuccess callback];
    H --> O[setIsSubmitting false];
    H --> P[toast.loading];
    P -- Error --> Q[toast.error];
    Q --> O;
    K --> O;
    L --> O;
```

## 4. 主要な関数・コンポーネント

-   **`ClaimFormContent({ onSuccess }: { onSuccess: () => void })`**:
    -   **役割**: メンバー連携のためのフォーム（コード入力、PIN入力）と送信ボタンを含むUIコンポーネント。連携成功時のコールバック関数`onSuccess`を受け取ります。
    -   **入出力**:
        -   **入力**: `onSuccess` (連携成功時に実行される関数)
        -   **内部状態**: `isSubmitting` (送信中フラグ), `error` (エラーメッセージ), `code` (入力された連携コード), `pin` (入力された認証PIN)
        -   **出力**: フォームUI、エラーメッセージ表示、送信ボタン

-   **`ClaimMemberDialog({ children }: { children?: React.ReactNode })`**:
    -   **役割**: `Dialog` コンポーネントをラップし、メンバー連携ダイアログのトリガーとコンテンツ全体を管理するコンポーネント。
    -   **入出力**:
        -   **入力**: `children` (カスタムトリガー要素)
        -   **内部状態**: `open` (ダイアログの開閉状態)
        -   **出力**: `Dialog` コンポーネント、デフォルトの「メンバー連携」ボタン、またはカスタムトリガー

## 5. データモデル・依存関係

-   **利用しているSupabaseテーブル**: 直接的なテーブル操作は行っていませんが、`acceptMemberInviteByCode` アクション内で内部的に利用される想定です（ドキュメント外）。
-   **インポートしている主要ライブラリ**:
    -   `react`: `useState`, `Suspense`
    -   `next/navigation`: `useSearchParams`
    -   `@/actions/member-invite-actions`: `acceptMemberInviteByCode` (サーバーアクション)
    -   `@/components/ui/*`: `Button`, `Input`, `Label`, `Dialog`, `DialogContent`, `DialogDescription`, `DialogFooter`, `DialogHeader`, `DialogTitle`, `DialogTrigger` (shadcn/uiコンポーネント)
    -   `sonner`: `toast` (通知ライブラリ)
    -   `lucide-react`: `UserPlus`, `Loader2`, `KeyRound`, `Lock` (アイコン)
    -   `@/lib/utils`: `cn` (クラス名結合ユーティリティ)
    -   `@/components/qr-scanner-dialog`: `QrScannerDialog` (QRコードスキャナーコンポーネント)

-   **依存している環境変数**: なし (直接的な定義はコード内に見られません)

## 6. セキュリティ・パフォーマンス上の注意点
-   **入力バリデーション**:
    -   連携コードは`toUpperCase()`で大文字に統一されます。
    -   認証PINは数値 (`[^0-9]`) のみ許可され、それ以外は除去されます。
    -   `code` と `pin` の両方が入力されているかどうかの基本的なチェックが行われます。
    -   `maxLength` 属性により、入力できる文字数が制限されています。
-   **サーバーアクション**: `acceptMemberInviteByCode` はサーバーアクションとして実装されており、機密性の高い処理（招待の承認）はクライアントサイドではなくサーバーサイドで実行されるべきです。
-   **UIフィードバック**:
    -   `isSubmitting` フラグにより、送信中はボタンが無効化され、ローディングスピナーが表示されます。
    -   `sonner` を使用して、処理の進行状況（ローディング）、成功、エラーをユーザーに分かりやすく通知します。
-   **URLパラメータの利用**: `useSearchParams` を介してURLパラメータ (`code`, `pin`) を取得できます。これは、招待リンクからの直接遷移を想定しており、UIの初期状態を設定するのに役立ちますが、URLパラメータの機密性には注意が必要です。PINのような機密情報はURLに直接含めるべきではないため、QRコード移行期や特定のシナリオでのみ使用されるべきです。
-   **QRコードスキャナー**: `QrScannerDialog` は、コードの入力を容易にし、手入力ミスを減らすためのUI/UX改善策です。
```