---
source_hash: ba80a3e711471b06ce6f5a3722c0f655
---

# `src/lib/push-notification.ts` の解説

## 1. 概要
本ファイルは、特定のチームとそのメンバーに対してWebプッシュ通知を配信するためのコアロジックを実装しています。
SupabaseのAdmin権限（Service Role Key）を利用して、セキュリティルール（RLS）をバイパスし、チーム全体のメンバーや特定の属性（学年、グループ）を持つユーザーの購読情報を取得します。
通知送信処理にはVAPIDキーに基づく認証を使用し、配信失敗時には無効な購読情報をデータベースから自動的に削除するクリーンアップ機能も備えています。

## 2. 設計意図と役割

### アーキテクチャ上の役割
本モジュールは、アプリケーションのバックエンド（APIルートやサーバーレスファンクションなど）から呼び出される「通知配信サービス」としての役割を果たします。フロントエンドや通常の認証済みAPIでは実行できない、データベース全体への広範なクエリと外部サービス（Web Push）との通信を担当します。

### 技術スタックの意図
1.  **Admin Clientの使用:** ユーザー全員の購読情報を確実に取得するため、RLS（Row Level Security）を無効化できる`SUPABASE_SERVICE_ROLE_KEY`を用いたAdmin Clientを採用しています。これにより、購読情報テーブル（`push_subscriptions`）への全アクセスを保証します。
2.  **Web-Pushライブラリ:** 標準的なWeb Pushプロトコルに対応するため`web-push`を採用。VAPID認証を通じて、安全に通知ペイロードを各ブラウザベンダーのプッシュサービスに中継します。
3.  **高度なターゲティング:** チーム管理者が通知を送信する際、特定の学年や所属グループに絞り込めるよう、メンバー情報（`graduation_year`, `group_members`）を用いた詳細なフィルタリングロジックが組み込まれています。

## 3. ロジックフロー / 構造図 (Mermaid)
`sendNotificationToTeam` 関数内の主要な処理フローとエラーハンドリングを示します。

```mermaid
graph TD
    A[開始: sendNotificationToTeam(teamId, payload)] --> B{Admin Supabase Client生成};
    B --> C[Step 1: 対象ユーザーIDの特定];
    C --> D[チーム管理者(team_admins)をユーザーID Setに追加];
    C --> E[メンバー情報(members, family_users, group_members)を取得];
    E --> F{メンバーごとのフィルタリング実行};
    F -- フィルタ指定なし --> G[isTarget = True];
    F -- フィルタ指定あり --> H{学年またはグループがターゲットに一致するか?};
    H -- Yes --> G;
    G --> I[関連する家族ユーザー(family_users)のIDをSetに追加];
    I --> J{ターゲットユーザーIDが存在するか?};
    J -- No --> K[終了];
    J -- Yes --> L[Step 2: 購読情報(push_subscriptions)を取得];
    L --> M{購読情報が存在するか?};
    M -- No --> K;
    M -- Yes --> N[Step 3: 全購読先へ通知を並行送信];
    N --> O(webpush.sendNotification);
    O -- 成功 --> P[配信成功];
    O -- 失敗 (Error Status Code 410/404) --> Q[データベースから購読情報を削除];
    O -- その他エラー --> R[エラーログを出力];
    N --> S[Promise.allSettledで待機];
    S --> T[終了];
```

## 4. 主要な関数・コンポーネント

| 名前 | 役割と入出力 |
| :--- | :--- |
| `vapidKeys` | VAPID公開鍵・秘密鍵を環境変数から読み込み保持します。`web-push`ライブラリの認証設定に使用されます。 |
| `PushPayload` (Type) | プッシュ通知のコンテンツ（タイトル、本文、URL）および、オプションのターゲット指定（`targetGradYears`, `targetGroupIds`）を定義します。 |
| `createAdminClient` | Supabase Service Role Keyを使用して、RLSを無視できる管理権限付きのSupabaseクライアントインスタンスを生成します。 |
| `sendNotificationToTeam` | **メイン処理**。チームIDとペイロードを受け取り、以下の処理を実行します：1. ターゲットユーザーIDリストの作成、2. 購読情報の取得、3. 通知の配信と期限切れ購読のクリーンアップ。 |

### 特筆すべきロジック: 学年ターゲティング計算

`sendNotificationToTeam` 内では、ターゲット学年 (`targetGradYears`) が相対的な値で指定されていると仮定し、現在の年度 (`currentFY`) を計算しています。

```typescript
// 現在の年度を計算 (簡易的な4月始まり)
const now = new Date();
const currentFY = now.getMonth() + 1 < 4 ? now.getFullYear() - 1 : now.getFullYear();

// メンバーの卒業年度(m.graduation_year)と現在のFYの差分(offset)を計算
const offset = m.graduation_year - currentFY;
// offset が targetGradYears に含まれていればターゲットとする
if (payload.targetGradYears.includes(offset)) isTarget = true;
```

このロジックにより、たとえばペイロードで `targetGradYears: [3]` と指定された場合、現在の会計年度から3年後に卒業予定のメンバー（例: 高校3年生、中学3年生など、システム設計に依存）をターゲットにすることができます。

## 5. データモデル・依存関係

### 利用しているSupabaseテーブル
| テーブル名 | 取得内容 | 使用目的 |
| :--- | :--- | :--- |
| `team_admins` | `user_id` | 通知を常に受け取るべき管理者ユーザーの特定。 |
| `members` | `id`, `graduation_year`, リレーション | フィルタリングの基本対象。卒業年度情報を提供。 |
| `family_users` | `user_id` | メンバーに紐づく家族ユーザー（通知を受ける主体）の特定。 |
| `group_members` | `group_id` | グループベースのターゲティングフィルタリングに使用。 |
| `push_subscriptions` | `endpoint`, `p256dh`, `auth_key` | 通知を配信するために必要なエンドポイントとキー情報。 |

### インポートしている主要ライブラリ
- `web-push`: Webプッシュ通知の送信プロトコルを処理。
- `@supabase/supabase-js`: Supabaseとのデータ連携。

### 依存している環境変数
| 環境変数 | 役割 |
| :--- | :--- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID公開鍵（クライアント側でも使用される可能性があるため`NEXT_PUBLIC_`接頭辞を持つ） |
| `VAPID_PRIVATE_KEY` | VAPID秘密鍵（サーバーサイドでの認証に使用） |
| `NEXT_PUBLIC_SUPABASE_URL` | SupabaseのプロジェクトURL |
| `SUPABASE_SERVICE_ROLE_KEY` | RLSをバイパスするための高権限キー |

## 6. セキュリティ・パフォーマンス上の注意点

### セキュリティ上の注意点
*   **Service Role Keyの厳格な管理:** `createAdminClient`関数は`SUPABASE_SERVICE_ROLE_KEY`を使用しており、これはデータベースの全権限にアクセスできる非常に強力なキーです。このファイルがサーバーサイド（API RoutesやEdge Functionsなど）以外で実行されないように、厳重な管理が必要です。
*   **VAPIDキーの保護:** `VAPID_PRIVATE_KEY`は外部に漏洩しないよう、環境変数として安全に管理する必要があります。

### パフォーマンス上の注意点
*   **N+1問題の回避:** メンバー情報取得時に、`family_users`や`group_members`などの関連情報をSelect句で取得しており、これによりリレーションデータのフェッチ回数を抑え、Supabaseへのクエリ数を最小限に抑えています。
*   **並列処理の限界:** 通知の送信（`webpush.sendNotification`）は`Promise.allSettled`を使って並列実行されます。通知対象ユーザー数が非常に多い場合（数千単位など）、実行環境（特にサーバーレス環境）の同時接続数やメモリ制限に注意が必要です。大量の通知を捌く場合は、キューイングシステム（例: Redis Queue, BullMQ, etc.）を導入することが推奨されます。
*   **購読情報のクリーンアップ:** 配信エラー（410 Gone, 404 Not Found）時に購読情報を即座に削除するロジックは、データベースの健全性を保ち、無駄な通知試行を防ぐ上で非常に重要です。