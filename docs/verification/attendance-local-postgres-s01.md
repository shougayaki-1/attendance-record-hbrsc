# 出欠Webの隔離PostgreSQL試験とS01再訪

2026年12月30日。基点 `18d5d89897e48b1d83efb80ac31b164663d0f139`、実装 `2421b8a023fd5152d77d39d247a1664f601af16c`。ローカルブランチは `codex/attendance-web-ordinary-integration-20261230`。

**通常業務の合成試験で、出席保存と欠席への変更をそれぞれDB再起動後まで確認した。正式受入は0/23のまま。** 現行Webの接続先とルートは変えていない。製品への接続、本人連携、配備は保留している。[前回の記録と固定23ケース](attendance-web-codex-integration.md) のうち、S01の通常業務とデータ処理の進捗を以下に記録する。

## S01の確認結果

[合成入力の作成](../../scripts/attendance-local/fixture.ts) で、チーム名と氏名10人を登録し、開催日の名簿をDBから全件読み直した。学年、生年月日、家族情報は未入力。単発予定を下書きで保存し、予定一覧が空であることを確認した。既存の公開計画から全員対象の予定、条件版、公開版、対象とその履歴、初期集計を同じDBへ書き込んだ。対象者P1は合成参加者として明示した。

[画面試験](../../scripts/attendance-local/s01-ui.test.tsx) は jsdom で名簿、予定一覧、ホームと回答欄を描画する。各保存で独立した読戻しが一致するまで前の表示を保つ。再訪のたびにReactルートを破棄し、同じ一時領域上でPostgreSQLを正常再起動した。起動時刻の変化を確認し、供給元と画面を作り直した。全員の氏名、チーム名、予定名、日本時間9時〜11時、P1の回答、人数、回答履歴を新しい接続で確認した。

| 時点 | P1の回答版 | 対象 | 回答済み | 参加予定 | 未回答 | 現回答の行数 | 回答履歴の行数 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 公開直後 | 0 | 10 | 0 | 0 | 10 | 0 | 0 |
| 出席を1回押した後 | 1 | 10 | 1 | 1 | 9 | 1 | 1 |
| 1回目の再訪、欠席を選択して保存する前 | 1 | 10 | 1 | 1 | 9 | 1 | 1 |
| 欠席への変更を明示的に保存した後 | 2 | 10 | 1 | 0 | 9 | 1 | 2 |
| 2回目の再訪 | 2 | 10 | 1 | 0 | 9 | 1 | 2 |

再訪時の現回答は欠席1件、履歴は出席→欠席の順。ホームの本人分の未回答は1件から0件へ変わり、予定全体の未回答は9件で維持された。予定全体の件数は一覧を別途読み直して照合した。

## 実装と不整合時の扱い

[レビュー用の基礎DDL](../db-review/attendance-v2-core.sql) はそのまま使い、隔離DB内の `attendance_v2_review` にだけ [共有備考・集計・保存](../../scripts/attendance-local/answers.sql) と [3つの読取関数](../../scripts/attendance-local/reads.sql) を追加した。試験用の [SQL呼出し](../../scripts/attendance-local/source.ts) と製品用の [未接続のサーバー側アダプター](../../src/server/attendance-next-postgres.ts) は [共通の型・ページ処理・行変換](../../src/lib/attendance-next/postgres-source.ts) を使う。

| 関数 | 検証した範囲 |
|---|---|
| `attendance_next_roster_read` | 基準日の在籍期間・グループ・学年設定。生年月日を優先し、ない場合は適用済みの手動基準から進級。期間の重複は未確認。53人を50人と3人に分けて取得。 |
| `attendance_next_schedule_read` | 日本時間の開始日を含み終了日を含まない期間。開始時刻とID順で、同時刻54件を含む57件を50件と7件に分けて取得。下書き・中止を除外。公開中は保存集計と対象・回答の再計算値を照合。確定後は最新確定版の参加者が指す履歴だけを集計。 |
| `attendance_next_answer_read` | 現在の対象世代、回答版、備考、遅刻・早退時刻、再回答待ち。対象外と未回答を区別。確定後は指定の履歴を参照。集計や最新履歴の矛盾、公開版の欠落は未確認。 |
| `attendance_next_answer_commit` | 1回のSQLで開催回、対象、集計、該当する現回答・再回答待ちをロックし、最新の開催状態・世代・期待回答版・期限・回答内容を照合。現回答1行の保存、履歴追記、再回答待ち解除、集計差分を一括確定。 |

- [保存と障害の試験](../../scripts/attendance-local/answers.test.ts) で、同じ初回回答版からの2接続の保存は1件確定、1件競合。別の参加者同士の変更も集計に残った。ロック待ちを確認してから締切を設定すると、待っていた回答は解除後に拒否され、履歴は増えなかった。
- 同じ内容・同じ時刻の再送は変更なし。再回答待ちの同値回答は新しい版を作る。再加入時は回答版を0から開始し、履歴連番を通算する。締切後の新対象者は規則が許す場合のみ開始前の初回を受け付ける。
- 集計更新にだけ失敗する合成制約を追加し、エラーが実際に最後の更新で起こったことを確認した。再起動後も現回答、履歴、再回答待ち、集計は変更前と同じだった。別の試験では確定後の読戻しだけを中断し、結果不明のまま自動再送せず、再訪で回答1件と履歴1件を確認した。
- [名簿と予定の試験](../../scripts/attendance-local/reads.test.ts) では、4月1日の進級、4月2日の出生境界、手動基準の切替、同一グループの重複、カーソル失効も検証した。

## 再現手順と隔離

Node 24.12.0、既存の依存関係、ローカルのDockerソケットとキャッシュ済みの `public.ecr.aws/supabase/postgres:17.6.1.139` を使った。実行したPostgreSQLは17.6。新しいパッケージは追加していない。[専用の起動処理](../../scripts/attendance-local/database.ts) は毎回新規コンテナの一時領域へ空のクラスタとDBを作る。外部ネットワークなし、イメージ取得なし、ホスト側ポート・ファイルの共有なし。DBはコンテナ内のUnixソケットだけを使い、既存DBの指定や環境変数からの接続先選択は受け付けない。空であることを確認した後にDDLを適用する。各試験後に停止し、一時コンテナとDBは破棄する。通常のVitest設定はこの専用試験を起動しない。

```sh
node scripts/perf/run-local.mjs test --config scripts/attendance-local/vitest.config.ts
node scripts/perf/run-local.mjs test src/lib/attendance-next/ src/features/attendance-navigation/ src/features/attendance-integration/ src/lib/roster-view.test.ts src/lib/grade-logic.test.ts src/lib/date-utils.test.ts
node scripts/perf/run-local.mjs types
node_modules/.bin/eslint --no-ignore --max-warnings=0 scripts/attendance-local/*.ts scripts/attendance-local/*.tsx src/server/attendance-next-postgres.ts src/lib/attendance-next/postgres-source.ts
```

- 隔離DB試験は3ファイル15件、既存の通常業務試験は28ファイル170件が合格。TypeScript、変更対象のESLint、差分の空白検査も成功した。
- PWA生成物を保全するため別のローカルコピーで `npm ci --offline --no-fund --no-audit --ignore-scripts` と `node scripts/perf/run-local.mjs build` を合成設定で実行した。Next.jsビルドは成功し、静的ページは32/32。配備やリリース作成はしていない。
- サブエージェントが読取SQL・境界試験と画面試験を分担し、別担当が保存処理をレビューした。公開版や最新履歴の欠落、算術的には正しい集計と実際の回答の不一致、同時更新を指摘し、修正後に再レビューした。Context7は月間上限に達したため、[PostgreSQL 17の行ロック](https://www.postgresql.org/docs/17/explicit-locking.html)、[時刻関数](https://www.postgresql.org/docs/17/functions-datetime.html)、[Dockerの隔離ネットワーク](https://docs.docker.com/engine/network/drivers/none/) の公式資料を参照した。

## 正式受入に残る範囲

- チーム登録と単発予定の作成・公開には合成入力専用のSQLを使った。製品の作成画面や一般の公開処理は未接続。P1と画面の受付中表示は試験で指定し、保存可否はDBで再評価した。本人連携、共有と正規のデータ供給は保留している。
- 現行の回答契約には開催回の期待版がない。DBはロックした現在の開催回を使い、対象世代と期待回答版を照合する。予定変更を表示した時点の版との照合、未回答への取消、遅刻・早退時刻の任意化、正式な確定・訂正処理は別途決める必要がある。
- 同一コンテナでのDB正常再起動と画面再生成を確認した。実ブラウザー・PWA・別端末・障害復旧、運営画面への自動反映、大規模時の性能と正式CIは未確認。集計取得時の再計算の負荷も未測定。
- 認証・認可・RLS・アクセス権の変更や試験、実データ・秘密・本番DB、旧データ移行、iOS変更、実通知、外部公開、push、PR・Issue操作、mainへの統合、配備は行っていない。
