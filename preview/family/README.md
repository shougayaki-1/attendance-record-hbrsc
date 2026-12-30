# 家族・共有・通知の合成UIプレビュー

最終仕様 `docs/attendance-web-final` の固定コミット 5f78c7404febadc6797a0c5b253930028179e3ea に基づく、#14 / #9 / #17 の画面と業務状態の実装候補。

このプレビューは **合成データと React のメモリ内状態だけ** を使う。既存製品の Next.js のルート、認証・認可・RLS、サーバー処理、DB、外部通知・リンク・秘密情報を処理する機能は追加・変更しない。表示例の「招待」「通知」「承認」「保存」は模擬操作であり、実際の招待リンクを発行したり通信したりしない。Vite の独立ハーネスは `preview/family/` に置き、本番ルーティングや Layout には接続しない。

## 確認手順

既存 lockfile の依存関係を用意してから次のように実施。Vite は既存の Vitest 依存に含まれる。新たな依存やサービスは不要。

```sh
npm ci --offline --ignore-scripts --no-audit --no-fund # キャッシュが用意されている場合
node_modules/.bin/tsc --noEmit --incremental false
node_modules/.bin/vitest run src/features/attendance-preview/family/model.test.ts
node_modules/.bin/eslint src/features/attendance-preview/family --ext .ts,.tsx
node_modules/.bin/vite build --config preview/family/vite.config.ts
node_modules/.bin/vite preview --config preview/family/vite.config.ts --host 127.0.0.1 --port 4177 --strictPort
```

`http://127.0.0.1:4177/` は既存製品と独立したローカルプレビュー。実環境の環境変数やログインは不要。終了後はプレビューサーバーを停止する。

Playwright が既に用意された隔離環境では `PLAYWRIGHT_MODULE=/path/to/playwright node preview/family/browser-smoke.cjs` で主要導線と320/390/768/1440pxを再現できる（ローカルプレビューのみ、外部リクエストを拒否）。Playwright の導入はこのPRでは行わない。

| 操作 | 確認ポイント |
|---|---|
| 保護者A → 家族を招待 → すべて選択 → 保護者C | 春と冬のみ対象。相手の確認画面を保護者Cのサンプルで表示 |
| 保護者C → 共有を開始 → 配信管理 | 春は共有中、冬（任意承認設定の別チーム）は運営確認待ち。運営画面の表示例で承認すると冬も一覧に入る |
| 保護者A → 春の他者に共有終了を依頼 → 保護者Bの画面で承諾 | 相手の確認前は共有中、承認後のみその共有が終了。別参加者や本人の回答を変更しない |
| メール通知を追加/停止 | `example.invalid` の合成値のみ、恒久共有から独立 |
| 予定・回答 | 回答対象の予定と全体公開で回答不要の予定が同一一覧に並ぶ。後者を未回答に数えない |
| 単発回答 → 回答/変更・備考の保存 → 予定・回答に戻る | 同じ参加者・開催回の画面上の確定結果が一致。他選手の情報は単発画面に含めない |
| 配信管理 | 回答対象・回答数・未回答・配送件数/結果を分離。失敗行だけ合成再試行状態へ変更 |

`src/features/attendance-preview/family/s01-links.ts` は共通型 Participant[] に対し一人目「本人」、二人目の「共同管理者二人」の合成関係を返す。S01の10人名簿とイベント担当が同一の参加者IDを使うためのアダプタ。製品の参加者連携機能ではない。

## 残条件（未成立の正式受入）

- このUIだけでは、実際のアカウント作成・参加者連携・招待・承認・共有解除・通知登録・単発回答保存や配送がサービスとして成立するわけではない。認証・認可・RLS、データ契約、永続化、通知と回答の管理、訂正履歴、競合・通信エラーは正式な実装承認後に別工程で確認する。
- 既存の保護された機能、全体の予定作成・回答、正式サービスの読み戻しにこの独立ハーネスをつなげていない。仕様またはCI合格を前提に本番反映しない。
- #14/#9/#17 はOpenのまま。静的・合成画面の確認結果はIssue全体の完成・運用受入を意味しない。

## 今回の検証

- TypeScript 全体の型検査合格。追加単体16件合格。追加ファイル ESLint 合格。独立Vite build 合格（gzip: JS 53.78 KiB、CSS 1.47 KiB。製品画面の性能測定とは別）。
- Mac Chromiumのローカル操作確認：一括招待と任意承認、P6依頼と相手承諾、閲覧不要時の回答区分、単発回答と画面をまたぐ読戻し、変更保存、配送失敗の再試行を確認。4画面×320/390/768/1440pxの横溢れなし、ページエラー0、外部通信0。
- 現行の全Vitestを秘密設定なしで実行した結果、125件合格、既存3 suite（Google Drive、メール、Push）は環境設定不足で開始前に停止。#3の合成CI基盤を統合した後に全体再検証が必要。

## 後続の合成縦スライスとの統合点

- 共通型 `src/lib/attendance-web/contracts.ts` の先行契約 a026b17 を同一パッチとして取り込んだ。#8の後続 af60e82 の `createSyntheticAttendanceModel(seed)` が提供する `navigation(accountId)`, `roster(query)`, `schedule(query)`, `responseRoster({teamId, occurrenceId})` は将来の合成一覧・詳細の受入投影に利用できる。同じ `SyntheticAttendanceSeed` の `participants`, `accounts`, `links`, `occurrences`, `occurrenceParticipants`, `responses` を参照する（リアルなアクセス判定の根拠にはしない）。
- S01は #25 の `makeTenPersonRoster().participants` を上記の `makeSampleLinks` に入力して P1本人・P2共同管理者2人の関連を表せる。合成データを統合する際に別の参加者IDを生成しない。#7/#18/#10担当の `EventRecord.occurrence`, `slots`, `currentAnswers` はこの表示状態の Occurrence、OccurrenceParticipant、Response へ射影可能。回答件数の型は共通 `ResponseCounts` に揃える。実際の予定変更・回答の確定/読み戻しはイベント担当の合成モデル `saveAnswer`, `counts`, `viewForPerspective` に統一する後工程とし、この家族画面固有の fixture による回答を製品の別保存経路にはしない。
- 共有・通知の UI 状態と予定の公開確定は別。#14の合成リンク、#17の表示用配送記録を別の契約として接続する。将来の正式契約に従う統合は未実施。現在のプレビューには別パッケージへの実行時依存はない。

## 2026-12-30 次工程：共有ワークスペースへの接続

`PersistedFamilyScreen({store, embedded?, panel?, accountId?})` を追加。合同UIから同じ `WorkspaceStore` を明示的に供給する設計。`family` は招待・終了依頼・通知先・模擬配送・選択中の参加者/予定/画面だけを所有し、共有関係の正本は `WorkspaceState.links`、回答はイベント側 `EventRecord.currentAnswers` / `answerHistory`。家族・単発画面とも `EventAnswerRow` と `eventWorkspaceCommand` を利用し、回答を書き写した別の保存先を持たない。ローカル確認と保存した選択の再訪復元は共通ストアのみを使用する。

`PersistedFamilyScreen` は一つの架空S01 roster（成人1名、家族共有例、その他参加者）を表示する。チームの任意承認設定は roster の既定値を読み、S01の共有追加・一括/個別招待・P6合意終了・通知先・架空配送結果が再訪後も保持される。旧の独立 fixture とは異なる。共通 workspace が複数チームを保存する仕様ではないため、異なるチームの一括招待の正式統合受入は残条件。

実在サービスとの照会・認証・認可・DB、秘密リンク生成や通知送信はない。配信管理で「成功例」「失敗例」は明示的な架空の配送結果、「再試行」はその表示状態だけ。単発表示は固定の合成開催回・参加者の例で、実URL/アカウントに関係させない。

### 再現

上記Viteビルド、localhostプレビューを起動し、`/persisted.html` を開く。固定S01試験例を用意するボタンは試験ハーネス専用で、共通合同UIの初期データは空のまま。ローカルキーも合同の操作データとは別の試験用キーを使用する。

既に使えるPlaywrightのある隔離環境では `PLAYWRIGHT_MODULE=/path/to/playwright node preview/family/persisted-browser-smoke.cjs`。外部への要求は中止する。確認後プレビューサーバーを停止する。

### 次工程の結果

- 新規11件＋旧16件＝27件の合成単体合格。TypeScript・追加Lint合格。Vite両エントリビルド成功。
- Mac上のChromiumで任意承認の待機・承認、P6依頼保留・確認、単発回答と家族回答の一致、配送結果/失敗再試行・選択した予定を複数回のブラウザ再訪で確認。320/390/768/1440px×4画面の横溢れ0、ページエラー0、外部通信0。
- #14/#9/#17の製品本番接続、正式環境受入、実データ・実配送は今回未実施。合同の初期性能実測とは別の検証。既存の3 Issueを閉じない。
