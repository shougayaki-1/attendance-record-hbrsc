```markdown
---
source_hash: 4ddfdf6ff7c517ad3e25858675dca0dc
---

# join-team-form.tsx の解説

## 1. 概要
このコンポーネントは、ユーザーが招待コードとPINを入力してチームに参加するためのフォームを提供します。QRコードスキャナーによるコード入力にも対応しており、UXを向上させています。

## 2. 設計意図と役割
ユーザーが招待されたチームにスムーズに参加できるように、直感的で分かりやすいUIを提供することを目的としています。
`next/server-actions` を利用して、クライアントサイドとサーバーサイドのロジックを分離し、セキュリティとメンテナンス性を向上させています。UIコンポーネントは `shadcn/ui` を活用し、一貫性のあるデザインとアクセシビリティを実現しています。`lucide-react` はアイコン描画に使用され、視覚的な分かりやすさを補強しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[JoinTeamForm コンポーネント] --> B{初期状態設定};
    B --> C[useState: isSubmitting];
    B --> D[useState: error];
    B --> E[useState: code];
    B --> F[useState: pin];

    G[ユーザー操作: コード入力] --> E;
    H[ユーザー操作: PIN入力] --> F;
    I[QRスキャナー起動] --> J(QRコード読み取り);
    J --> E;

    K[フォーム送信ボタンクリック] --> L{handleSubmit 関数実行};
    L --> M{入力値バリデーション};
    M -- OK --> N[acceptMemberInviteByCode 実行];
    M -- NG --> O[エラーメッセージ表示];
    N --> P{APIレスポンス判定};
    P -- 成功 --> Q[成功トースト表示];
    Q --> R[ページリダイレクト("/")];
    Q --> S[ページリフレッシュ];
    P -- 失敗 --> T[エラーメッセージ表示];
    T --> U[エラーtoast表示];

    L --> V[isSubmitting = true];
    L --> V --> W[isSubmitting = false];
    N --> V;

    X[補足情報表示] --> Y[UI描画];
    Z[QRスキャナーダイアログ] --> Y;

    style A fill:#f9f,stroke:#333,stroke-width:2px;
    style N fill:#bbf,stroke:#333,stroke-width:2px;
    style Q fill:#afa,stroke:#333,stroke-width:2px;
    style T fill:#fba,stroke:#333,stroke-width:2px;
```

## 4. 主要な関数・コンポーネント
- **`JoinTeamForm({ initialCode, initialPin })`**:
    - **役割**: チーム参加フォームのメインコンポーネント。招待コードとPINの入力、フォーム送信、およびエラーハンドリングを行います。
    - **入力**:
        - `initialCode`: 初期表示される連携コード (string, optional)。
        - `initialPin`: 初期表示される認証PIN (string, optional)。
    - **出力**: JSX要素 (UI)。

- **`useState`**:
    - **`isSubmitting`**: フォーム送信中かどうかを示すフラグ。
    - **`error`**: フォーム送信時のエラーメッセージ。
    - **`code`**: 現在入力されている連携コード。
    - **`pin`**: 現在入力されている認証PIN。

- **`handleSubmit(formData)`**:
    - **役割**: フォーム送信時の非同期処理。入力値のバリデーション、`acceptMemberInviteByCode` アクションの実行、結果に応じたトースト表示とリダイレクトを行います。
    - **入力**: `FormData` (フォームデータ)。
    - **出力**: なし (副作用として状態更新、APIコール、リダイレクトを実行)。

- **`acceptMemberInviteByCode(code, pin)`**:
    - **役割**: サーバーアクション。入力されたコードとPINを使用してメンバー招待を受け付ける。
    - **入力**:
        - `code`: 連携コード (string)。
        - `pin`: 認証PIN (string)。
    - **出力**: `{ success: boolean, message?: string }` の形式で結果を返す。

- **`Card`, `CardContent`, `CardDescription`, `CardFooter`, `CardTitle`**:
    - **役割**: `shadcn/ui` 提供のUIコンポーネント。フォームの構造化とスタイリングに使用。

- **`Button`**:
    - **役割**: `shadcn/ui` 提供のボタンコンポーネント。フォーム送信に使用。

- **`Input`**:
    - **役割**: `shadcn/ui` 提供の入力フィールドコンポーネント。コードとPINの入力に使用。

- **`Label`**:
    - **役割**: `shadcn/ui` 提供のラベルコンポーネント。入力フィールドと関連付ける。

- **`Loader2`**:
    - **役割**: `lucide-react` 提供のローディングスピナーアイコン。送信中に表示。

- **`KeyRound`, `Lock`, `Info`**:
    - **役割**: `lucide-react` 提供のアイコン。UIの視覚的要素として使用。

- **`toast`**:
    - **役割**: `sonner` ライブラリによるトースト通知。成功・失敗メッセージの表示に使用。

- **`useRouter`**:
    - **役割**: `next/navigation` 提供のフック。ページ遷移（リダイレクト）に使用。

- **`cn`**:
    - **役割**: `lib/utils` で定義されたヘルパー関数。条件付きでCSSクラスを結合するために使用。

- **`QrScannerDialog`**:
    - **役割**: QRコードスキャナーを表示し、スキャン結果をコールバック関数 (`setCode`) に渡すカスタムコンポーネント。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: 直接的な利用はないが、`acceptMemberInviteByCode` アクションが内部でSupabaseにアクセスし、招待情報の検証・更新を行うと想定される。
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築。
    - `next/navigation`: ルーティング。
    - `sonner`: トースト通知。
    - `lucide-react`: アイコン。
    - `shadcn/ui`: UIコンポーネント (`Card`, `Button`, `Input`, `Label` など)。
    - `@/actions/member-invite-actions`: サーバーアクション (`acceptMemberInviteByCode`)。
    - `@[/components/ui/*]`: `shadcn/ui` のカスタムコンポーネント。
    - `@[/components/qr-scanner-dialog]`: カスタムQRスキャナーダイアログコンポーネント。
    - `@[/lib/utils]`: ヘルパー関数 (`cn`)。
- **依存している環境変数**: 明示的にコード内に定義されている環境変数はなし。サーバーアクション内で必要とされる可能性はある。

## 6. セキュリティ・パフォーマンス上の注意点
- **入力バリデーション**:
    - コードは `toUpperCase()` で大文字に変換され、`maxLength={6}` および `required` で検証されます。
    - PINは正規表現 `/[^0-9]/g` で数字以外を除去し、`maxLength={4}` および `required` で検証されます。
    - フロントエンドでのバリデーションに加え、`acceptMemberInviteByCode` サーバーアクション内でも厳格なバリデーションを実施することが重要です。
- **サーバーアクションの利用**: `acceptMemberInviteByCode` をサーバーアクションとして定義することで、機密性の高い処理（招待コードの検証、DB更新など）をクライアントサイドから分離し、セキュリティを向上させています。
- **POSTリクエスト**: フォーム送信は `action={handleSubmit}` を介してPOSTリクエストとして扱われ、CSRF対策などの恩恵を受けられます。
- **パフォーマンス**:
    - QRコードスキャナーは必要時にのみ表示されるため、初期ロードパフォーマンスに影響を与えません。
    - `router.refresh()` は、データ更新後にキャッシュを無効化し、最新のデータを表示するために使用されます。頻繁な使用はパフォーマンスに影響する可能性があるため、必要最小限に留めるべきです。
    - `initialCode` および `initialPin` props により、URLパラメータなどから初期値を設定でき、UXを向上させつつ、再レンダリングの最適化に寄与する可能性があります。
- **エラーハンドリング**: ユーザーフレンドリーなエラーメッセージを `toast` とフォーム内の `error` state で表示しています。サーバーアクションからのエラーメッセージを適切にユーザーに伝えることが重要です。
```