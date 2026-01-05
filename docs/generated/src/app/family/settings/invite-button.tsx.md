```markdown
---
source_hash: 4246b62f13e9bd5dcdc75218e95d7477
---

# src/app/family/settings/invite-button.tsx の解説

## 1. 概要
このコンポーネントは、家族グループへの招待リンクを生成・表示し、QRコード化する機能を提供します。
ユーザーはボタンをクリックして招待リンクを取得し、それをコピーしたり、QRコードを共有したりできます。

## 2. 設計意図と役割
家族グループへの招待機能をユーザーインターフェースから容易に利用可能にするために作成されました。
*   **再利用性**: `familyId` をpropsで受け取ることで、異なる家族グループに対して招待リンクを生成できます。
*   **動的インポート**: QRコード生成ライブラリ `qrcode` を動的インポートすることで、初期バンドルサイズを削減し、QRコード生成が必要な場合にのみライブラリをロードするようにしています。
*   **UI/UX**: 招待リンクの生成、コピー、QRコード表示といった一連の操作を、直感的かつスムーズに行えるように設計されています。
*   **技術スタック**: React (Next.js App Router), Tailwind CSS (UIコンポーネント), Lucide React (アイコン), Sonner (トースト通知)。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[InviteButton コンポーネント] --> B{招待リンク表示状態?};
    B -- No --> C[招待リンク発行ボタン];
    C --> D[handleGenerate 関数実行];
    D --> E[createInviteLink (Server Action) 実行];
    E --> F[招待トークン取得];
    F --> G[招待URL生成];
    G --> H[QRコード生成ライブラリ (動的インポート)];
    H --> I[QRコードデータURL生成];
    I --> J[inviteUrl, qrDataUrl State 更新];
    J --> K[招待リンク・QRコード表示];
    B -- Yes --> K;
    K --> L[コピーボタン];
    L --> M[handleCopy 関数実行];
    M --> N[navigator.clipboard.writeText];
    N --> O[isCopied State 更新];
    O --> P[コピー完了表示];
    K --> Q[QRコード表示ボタン];
    Q --> R[setShowQr(true)];
    R --> S[Dialog (QRコード表示) 開く];
    S --> T[Image コンポーネント (qrDataUrl)];
    T --> U[Dialog 閉じる (setShowQr(false))];
```

## 4. 主要な関数・コンポーネント
- **`InviteButton({ familyId: string })`**:
    - **役割**: 招待リンクの生成、表示、コピー、QRコード表示のUIとロジックを管理するReactコンポーネント。
    - **props**:
        - `familyId`: 招待リンクを生成する対象の家族グループID。
    - **state**:
        - `inviteUrl`: 生成された招待リンクのURL。
        - `isLoading`: 招待リンク生成中のローディング状態。
        - `isCopied`: 招待リンクがコピーされた後の表示状態。
        - `showQr`: QRコード表示ダイアログの開閉状態。
        - `qrDataUrl`: 生成されたQRコードのData URL。
    - **関数**:
        - `handleGenerate()`: 招待リンクとQRコードを生成する非同期関数。`createInviteLink` Server Action を呼び出し、`qrcode` ライブラリでQRコードを生成します。
        - `handleCopy()`: 招待リンクをクリップボードにコピーする関数。

- **`Button`, `Input`, `Dialog` (from "@/components/ui/**")**:
    - **役割**: UI要素を提供。
    - **依存関係**: shadcn/ui

- **`createInviteLink(familyId: string)` (from "@/actions/family-actions")**:
    - **役割**: サーバーサイドで招待トークンを生成し、データベースに保存するServer Action。
    - **返り値**: 生成された招待トークン。

- **`Loader2`, `Copy`, `Check`, `QrCode` (from "lucide-react")**:
    - **役割**: アイコン表示。

- **`toast` (from "sonner")**:
    - **役割**: ユーザーへのフィードバック（成功・エラーメッセージ）表示。

- **`Image` (from "next/image")**:
    - **役割**: QRコードの画像表示。

## 5. データモデル・依存関係
- **Supabase テーブル**:
    - `invites`: 招待トークン、有効期限、関連する `family_id` などを格納していると推測されます（`createInviteLink` Server Action が参照）。
- **インポートしている主要ライブラリ**:
    - `react`: UI構築
    - `next/image`: 画像最適化
    - `lucide-react`: アイコン
    - `sonner`: トースト通知
    - `qrcode`: QRコード生成 (動的インポート)
- **依存している環境変数**:
    - `NEXT_PUBLIC_APP_URL` (または `window.location.origin` を利用): アプリケーションのオリジンURLを取得するために使用されます。

## 6. セキュリティ・パフォーマンス上の注意点
- **招待リンクの有効期限**: 招待リンクは一定時間（コード上では24時間と表示）で無効化されるべきです。`createInviteLink` Server Action でこの有効期限を適切に管理し、データベースにも保存してください。
- **動的インポート**: `qrcode` ライブラリを動的インポートすることで、初期ロード時のパフォーマンスが向上します。このアプローチは適切です。
- **CSRF対策**: Server Action (`createInviteLink`) を使用しているため、Next.js のCSRF保護機能が有効になっているはずですが、念のため確認してください。
- **Rate Limiting**: 招待リンクの不正な大量生成を防ぐため、Server Action に対して適切なレート制限を実装することを検討してください。
- **URLエンコーディング**: `window.location.origin` は通常安全ですが、もし動的に生成される部分（家族IDなど）がURLに含まれる場合は、適切なエンコーディングが必要になる場合があります。今回は `familyId` は `createInviteLink` の引数であり、直接URLには含まれていないため問題ありません。QRコード化されるURL自体は `window.location.origin` と `token` のみなので、問題ないと考えられます。
```