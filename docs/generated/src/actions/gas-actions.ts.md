---
source_hash: fa604dda70d429c4cac3e5525c6c83eb
---

# gas-actions.ts の解説

## 1. 概要
このファイルは、Google Apps Script (GAS) を利用してメール送信を行うためのサーバーアクション群を提供します。
これにより、アプリケーションから招待メールや汎用通知メールを効率的に送信できます。
GASへのリクエストは、POSTメソッドでJSON形式のペイロードを送信することで行われます。

## 2. 設計意図と役割
本ファイルは、アプリケーションのメール送信機能をGASに委譲することで、サーバーサイドの負荷を軽減し、メール配信の信頼性とスケーラビリティを確保することを目的としています。
*   **役割**: GASメール送信機能へのインターフェースとして機能し、ビジネスロジックからメール送信の詳細を抽象化します。
*   **技術スタック**:
    *   `"use server"`: Next.js の Server Actions を使用し、クライアントサイドからの直接的な実行を防ぎ、サーバーサイドでのみ実行されることを保証します。
    *   `fetch`: 非同期HTTPリクエストを送信するために使用されます。
    *   `date-fns`: 日付フォーマットのために利用されます。
    *   `process.env`: 環境変数からGASのURLとAPIトークンを取得します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Server Action 呼び出し] --> B{sendBatchMailViaGas / sendNotificationMail};
    B --> C[MailMessage 配列生成];
    C --> D[sendToGas 呼び出し];
    D -- GAS_URL, API_TOKEN 確認 --> E{設定あり?};
    E -- No --> F[設定不足エラー];
    D -- メッセージ数確認 --> G{送信対象あり?};
    G -- No --> H[対象なしエラー];
    D --> I[fetch リクエスト準備];
    I --> J[POST /GAS_URL];
    J -- Payload: {token, messages} --> K[GAS API];
    K -- レスポンス --> L[res.json()];
    L --> M{GAS success?};
    M -- Yes --> N[送信成功: {success: true, count}];
    M -- No --> O[GASエラー: {success: false, message}];
    J -- 例外発生 --> P[Fetchエラー: {success: false, message}];
```

## 4. 主要な関数・コンポーネント
- **`MailMessage` type**:
    *   **役割**: GASへ送信するメールの汎用的なメッセージ形式を定義します。
    *   **入出力**:
        *   `recipient`: string (メール受信者のアドレス)
        *   `subject`: string (メール件名)
        *   `body`: string (メール本文)

- **`sendBatchMailViaGas(teamName: string, invitations: InvitationData[], origin: string)`**:
    *   **役割**: 複数の招待データを元に、GAS経由で一括招待メールを送信します。
    *   **入出力**:
        *   **引数**:
            *   `teamName`: string - チーム名
            *   `invitations`: `InvitationData[]` - 招待データ配列
            *   `origin`: string - アプリケーションのオリジンURL
        *   **戻り値**: `Promise<{ success: boolean; count?: number; message?: string }>` - 送信結果

- **`sendNotificationMail(recipients: string[], subject: string, body: string)`**:
    *   **役割**: 指定された受信者リスト、件名、本文で汎用的な通知メールをGAS経由で送信します。
    *   **入出力**:
        *   **引数**:
            *   `recipients`: string[] - 受信者のメールアドレス配列
            *   `subject`: string - メール件名
            *   `body`: string - メール本文
        *   **戻り値**: `Promise<{ success: boolean; count?: number; message?: string }>` - 送信結果

- **`sendToGas(messages: MailMessage[])`**:
    *   **役割**: 共通のロジックを用いて、`MailMessage` の配列をGAS APIに送信します。
    *   **入出力**:
        *   **引数**:
            *   `messages`: `MailMessage[]` - 送信するメールメッセージの配列
        *   **戻り値**: `Promise<{ success: boolean; count?: number; message?: string }>` - 送信結果

## 5. データモデル・依存関係
- **Supabaseテーブル**: 直接的な依存関係はありませんが、`InvitationData` 型は`member-invite-actions`モジュールからインポートされており、その元データがSupabase等から取得されていると想定されます。
- **インポートしている主要ライブラリ**:
    *   `date-fns`: 日付フォーマット
- **依存している環境変数**:
    *   `GAS_MAIL_APP_URL`: GAS Web アプリケーションのURL
    *   `GAS_API_TOKEN`: GAS API への認証トークン

## 6. セキュリティ・パフォーマンス上の注意点
- **環境変数**: `GAS_URL` および `API_TOKEN` は機密情報であるため、`.env` ファイル等で適切に管理し、本番環境では安全な方法で注入してください。
- **`"use server"`**: このディレクティブにより、これらの関数はサーバーサイドでのみ実行されるため、APIトークンなどの機密情報がクライアントに漏洩するリスクを防ぎます。
- **`cache: "no-store"`**: GASへのリクエストは、常に最新の情報を反映させる必要があるため、キャッシュしない設定にしています。これにより、リクエストごとに最新のメール送信処理が実行されます。
- **エラーハンドリング**: GAS側でのエラーや `fetch` 失敗時のエラーを `console.error` で記録し、呼び出し元にエラー情報を返却しています。堅牢なシステムのためには、これらのエラーをより詳細にロギングしたり、監視システムに通知したりすることを検討してください。
- **レートリミット**: GASには送信制限がある可能性があります。大量のメールを短時間に送信する場合、GAS側の制限に抵触しないよう、送信処理をバッチ化したり、送信間隔を調整したりするロジックを検討する必要があるかもしれません。