# Attendance events · 合成デモ

最終仕様: [固定コミット](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)。
関連 #7 #18 #10。main 基点 efdeff88。実運用ルートとDBにはまだ接続しない。

## 起動と確認
- リポジトリの通常手順で依存関係を準備。
- `./node_modules/.bin/vitest run src/features/attendance-preview/events/model.test.ts`
- `./node_modules/.bin/tsc --noEmit`
- `./node_modules/.bin/vite build --config scripts/attendance-events-preview/vite.config.ts`
- ローカルプレビューは `./node_modules/.bin/vite --config scripts/attendance-events-preview/vite.config.ts` から `http://127.0.0.1:4179/scripts/attendance-events-preview/`。静的Viteのみ。本番Next.jsのルート、認証、DB、API、通知、環境変数は使わない。

## UIでの操作

既定は氏名10名の合成名簿。「予定を作成」→名称と日時→「チーム全員」→「公開前に確認」→「公開する」→本人欄「出席」→運営状況（対象10・回答済1・未回答9・参加予定1）を表示。初回回答は一操作、変更はフォームで明示保存。合成利用者・合成時刻の選択は「合成シナリオの設定」の中だけに置いた。学年/グループ8人の名簿では対象行の追加、交差条件、例外固定、閲覧全員と回答者限定の違いを確認。繰返しの除外・会場上書き、変更時の再回答、中止、未来時刻へ進めて開催開始の対象確定、明示訂正の履歴を確認可能。

## 各担当との接続

- 共通契約 : `src/lib/attendance-web/contracts.ts`（担当 #8 の a026b17 / 82f3323 の共通内容）
- 名簿 : `src/features/attendance-roster/{model,grade,fixtures}.ts`（担当 #25 の e90f959＋RosterResult discriminated union修正と同じ依存を同梱。統合時は #25 の最新正本を使い重複適用しない）
- 予定業務 : `src/features/attendance-preview/events/model.ts` の `publishDraft, refreshTargets, saveAnswer, counts, amendEvent, cancelEvent, correctAnswer`。業務結果 EventRecord.occurrence/slots/currentAnswers は共通 Occurrence/OccurrenceParticipant/Response の拡張。slotsに開催時の表示名を記録する。 #30 の統計側が確定対象と現在回答を読み取れる。
- 共通UIへの接続 : `OccurrenceEditor`, `EventAnswerRow` の純React部品。 `ProjectRoster` を注入し、選択基準時点の適格名簿を返す。実認証・実データとは接続しない。 `viewForPerspective` の引数は既に与えられた合成表示文脈であり、認証・認可ではない。
- 家族 #14 のS01 links（親の統合で同じP1/P2 IDを入力）、単発回答と通知は別契約。表示側の選択で永続化や権限を与えない。#17配送結果は別の実装。

## 検証（合成のみ）

- 件数と状態の14ケース Vitest PASS（未来年公開・条件の和/積・閲覧/回答分離・固定・締切・追加/退団・確定と訂正・再回答・繰返し・時刻入力/競合）。型検査 PASS、追加ファイル ESLint PASS。
- Vite 静的ビルド PASS。Mac Chrome 390×844の合成一連操作 S01 10/1/9/1 表示確認、1440×900で閲覧だけの別参加者に回答ボタンなし確認。ファイルだけの静的ビルドを使用しネットワーク要求遮断。追加のローカル起動サーバはサンドボックス制約により提供せず。
- 全 Vitest 従来Driveテスト1件が仮環境で失敗し他162件成功（追加4ケース前の実行）。性能担当が合成テストの環境初期化を修正済み、統合時再計測が必要。今回の機能は本番/実DB保存なし。通常CIの最終成功は統合またはGitHubワークフロー結果で別に検証する。
- 隔離 Vite のJS gzip約70 kBはこの合成部品だけの測定であり、製品初期JS/操作時間の改善を証明しない。

## 残範囲

永続化と確定処理、同時更新・通信結果不明の実環境、安全な本番接続は別工程。未来対象評価は注入する有効日名簿の観測時点の正確さに依存し、合成インメモリ記録は実DB履歴を代用しない。公開予約・定型/添付の本番処理、対象外となった人の正式履歴説明、実環境年度更新や性能・実機確認は別担当と統合する。固定対象の解除は明示編集時のみ。全Issue受入完了としない。

