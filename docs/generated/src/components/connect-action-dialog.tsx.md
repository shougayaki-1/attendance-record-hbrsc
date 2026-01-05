```markdown
source_hash: 582f226420a8ccee05a930901f8f4add
---

# connect-action-dialog.tsx の解説

## 1. 概要
このコンポーネントは、ユーザーが家族やチームに連携するためのダイアログを提供します。コード入力、QRコードスキャン、招待リンク生成の3つの方法で参加できます。

## 2. 設計意図と役割
ユーザーがAttendanceアプリの機能を利用するために、家族やチームへの参加を容易にするためのUIコンポーネントです。Next.jsのクライアントコンポーネントとして実装され、`next/navigation`によるルーティング、`@/components/ui`からのUIコンポーネント、`sonner`によるトースト通知、そしてカスタムアクション(`@/actions/`)を利用しています。QRコードスキャン機能のために`@yudiel/react-qr-scanner`を動的にインポートし、SSRを回避しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Dialog Trigger] --> B{ConnectActionDialog};
    B --> C[Tabs: Code, Scan, Invite];

    C -- Code Tab --> D{Input: Code, PIN};
    D --> E[Handle Code Submit];
    E -- executeJoinProcess --> F[acceptMemberInviteByCode];

    C -- Scan Tab --> G[Dynamic Scanner Component];
    G -- onScan --> H{Handle Scan};
    H -- executeJoinProcess --> I{acceptMemberInvite / joinFamily};

    C -- Invite Tab --> J[Generate Invite QR];
    J -- createInviteLink --> K[setInviteLink, setQrUrl];
    K --> L[Display QR, Copy/Share Buttons];

    E --> M[toast.loading/success/error];
    H --> M;
    F --> M;
    I --> M;
    G -- Loading State --> N[Loader2 Component];
    J -- Loading State --> N;

    B -- Dialog Open/Close --> O[setOpen];
    B -- Active Tab Change --> P[setActiveTab];
```

## 4. 主要な関数・コンポーネント
- **`ConnectActionDialog({ familyId }: Props)`**:
    - 役割: 連携アクションダイアログ全体を管理するReactコンポーネント。
    - 入力: `familyId` (string | undefined) - 招待リンク生成時に使用される家族ID。
    - 出力: UI要素 (Dialog, Tabs, Input, Buttonなど)。
- **`useState`**:
    - `open`: ダイアログの表示状態を管理。
    - `activeTab`: 現在アクティブなタブ (code, scan, invite) を管理。
    - `code`: 連携コード入力フィールドの値。
    - `pin`: 認証PIN入力フィールドの値。
    - `isSubmitting`: 連携処理中のローディング状態を管理。
    - `qrUrl`: 生成された招待QRコードのData URL。
    - `inviteLink`: 生成された招待リンクURL。
    - `inviteLoading`: 招待リンク生成中のローディング状態を管理。
- **`useRouter()`**:
    - 役割: Next.jsのルーティング操作 (例: `router.refresh()`) を行う。
- **`dynamic(() => import('@yudiel/react-qr-scanner').then(mod => mod.Scanner), { ssr: false, loading: () => ... })`**:
    - 役割: QRコードスキャナーコンポーネントを動的にインポート。SSRを無効にし、ロード中はローダーを表示。
- **`executeJoinProcess(type: 'code' | 'member_token' | 'family_token', val1: string, val2?: string)`**:
    - 役割: 連携処理のメインロジック。指定されたタイプと値に基づいて、適切なアクション関数(`acceptMemberInviteByCode`, `acceptMemberInvite`, `joinFamily`)を呼び出し、結果をトースト通知で表示。
    - 入力:
        - `type`: 連携の種類 ('code', 'member_token', 'family_token')。
        - `val1`: コード、メンバー招待トークン、または家族招待トークン。
        - `val2`: PIN (typeが'code'の場合のみ使用)。
    - 出力: Promise<void> (連携処理の実行)。
- **`handleCodeSubmit()`**:
    - 役割: コード入力タブでの「連携する」ボタンクリック時のハンドラー。入力値のバリデーションと`executeJoinProcess`の呼び出し。
- **`handleScan(detectedCodes: { rawValue: string }[])`**:
    - 役割: QRコードスキャン結果のハンドラー。検出されたQRコードのURLを解析し、適切な連携処理 (`executeJoinProcess`) を実行。
- **`generateInviteQr()`**:
    - 役割: 家族招待タブで招待QRコードとリンクを生成する非同期関数。`createInviteLink`を呼び出し、`qrcode`ライブラリでQRコードを生成。
- **`useEffect(() => { ... }, [open, activeTab, familyId, qrUrl])`**:
    - 役割: ダイアログが開かれ、招待タブがアクティブになった場合に`generateInviteQr`を呼び出す。
- **`handleCopyLink()`**:
    - 役割: 招待リンクをクリップボードにコピーする。
- **`handleShareLink()`**:
    - 役割: Web Share APIを使用して招待リンクを共有、または共有できない場合はコピーを促す。
- **`Dialog` / `DialogTrigger` / `DialogContent` / `DialogHeader` / `DialogTitle` / `DialogDescription`**:
    - 役割: UIコンポーネントライブラリ (`@radix-ui/react-dialog`など) から提供されるモーダルダイアログの構造を定義。
- **`Tabs` / `TabsList` / `TabsTrigger` / `TabsContent`**:
    - 役割: UIコンポーネントライブラリ (`@radix-ui/react-tabs`など) から提供されるタブ表示の構造を定義。
- **`Input` / `Label` / `Button`**:
    - 役割: UIコンポーネントライブラリ (`@/components/ui`以下) から提供される基本的なフォーム要素とボタン。
- **`toast`**:
    - 役割: `sonner`ライブラリからの関数。ユーザーへのフィードバック（ローディング、成功、エラー）を表示。
- **`UserPlus`, `Loader2`, `KeyRound`, `Lock`, `QrCode`, `Users`, `Copy`, `Share2`**:
    - 役割: `lucide-react`ライブラリからのアイコンコンポーネント。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - 明示的な言及はないが、`@/actions/member-invite-actions.ts`や`@/actions/family-actions.ts`内で、メンバー招待や家族情報の生成・検証が行われていると推測される。これらはSupabaseのテーブル (例: `members`, `family_invites`, `families`) と連携している可能性が高い。
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築。
    - `next/navigation`: ルーティング (`useRouter`, `router.refresh`)。
    - `next/dynamic`: 動的インポート。
    - `qrcode`: QRコード生成。
    - `@yudiel/react-qr-scanner`: QRコードスキャン。
    - `sonner`: トースト通知。
    - `lucide-react`: アイコン。
    - `@/components/ui/*`: カスタムUIコンポーネント (Radix UIなどをベースにしている可能性)。
    - `@/actions/*`: バックエンドロジックを担うカスタムアクション。
- **依存している環境変数**:
    - `NEXT_PUBLIC_APP_URL` (または `window.location.origin` から推測されるベースURL): 招待リンク生成時に必要。

## 6. セキュリティ・パフォーマンス上の注意点
- **バリデーション**:
    - コード入力 (`code`): 6桁の英数字（大文字に変換）。
    - PIN入力 (`pin`): 4桁の数字のみ。
    - QRコードスキャン: URLのオリジンチェック (`window.location.origin`)、パスのパターンマッチング (`/invite/member/`, `/invite/family/`, `/onboarding`) による不正なURLへのアクセス防止。
    - バックエンドアクション (`acceptMemberInviteByCode`, `joinFamily`など) での厳格な権限チェックおよび入力値の検証が不可欠。
- **パフォーマンス**:
    - `Scanner`コンポーネントの動的インポート (`dynamic(() => ..., { ssr: false })`): クライアントサイドでのみロードされ、初期レンダリングのパフォーマンスを向上させ、SSRエラーを防ぐ。
    - `loading`オプションでのローダー表示: ユーザーエクスペリエンスを向上。
    - `router.refresh()`: 連携成功後にキャッシュをクリアし、最新のデータを表示。
    - QRコード生成 (`generateInviteQr`) は`useEffect`内で`open`, `activeTab`, `familyId`, `qrUrl`の変更を監視して実行されるため、必要最小限のタイミングで実行される。
- **セキュリティ**:
    - 招待トークン/コードの有効期限管理: バックエンドで適切に実装されている必要がある。
    - 招待リンクの共有: 生成されたリンクを誰でもアクセスできるため、リンクの有効期限や、招待されたユーザーの権限昇格がないか慎重に設計する必要がある。
    - `navigator.clipboard.writeText()`: クリップボードへの書き込みはユーザーの許可なしに行われる場合があるため、APIの挙動を理解しておく。
```