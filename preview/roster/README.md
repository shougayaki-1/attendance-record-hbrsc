# 名簿・学年・グループ・年度の合成実装 (#25/#30)

基点 main efdeff88、設計正本 5f78c7404febadc6797a0c5b253930028179e3ea。
共通型 a026b17 を同一patchで取り込み。ここで提供する機能は合成状態用の業務ロジック、画面、差分更新契約、読取モデル、CSV、年度と履歴。Next本番のlayout、routing、認証・認可/RLS、DBへの接続、デプロイを変更しない。独立ハーネスはReactメモリ上で操作し、ページを再読み込みすると初期状態に戻る。合成の保存成功を本番で永続化できたという意味にしない。既存環境変数や現行接続先は使用しない。

## 実行
```sh
npm ci --ignore-scripts --no-audit --no-fund
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/features/attendance-roster --ext .ts,.tsx
node_modules/.bin/vitest run src/features/attendance-roster/roster.test.ts
node_modules/.bin/vite build --config preview/roster/vite.config.ts
node_modules/.bin/vite preview --config preview/roster/vite.config.ts --host 127.0.0.1 --port 4181 --strictPort
```
別途用意済みのPlaywrightで `PLAYWRIGHT_MODULE=/path/to/playwright node preview/roster/browser-smoke.cjs` を実行できる。外部通信を拒否し、ローカルハーネスのみを閲覧。使用後はプレビューサーバーを停止。ビルド成果物をGitに追加しない。

## #25
- 氏名のみの成人10人の登録・チーム名のみ作成、任意の学年自動/DOB不明の手動基準年度、例外入力、連続登録。
- 任意一段分類・複数グループ・適用日の差分所属（変更なし0書込）、退団と再入団・グループ履歴。
- 全名簿を検索してから50件単位のカーソル。共通契約のParticipantLinkを渡された時のみ連携状態を表示・絞り込み（渡されていない場合は未確認）。CSVを必要時に分割読み込み、行別差分・未解決行の確認・確認済みCSVの原子的な合成反映・競合/同一操作の重複なし。
- 名簿の一覧・詳細編集を同一ワークスペースに配置。設定値は将来の新規予定の公開/締切/共有設定に引き渡す。

## #30
- JST4/1の年度と4/2のDOB区切り、現在/次年度の学年・在籍変更予定を確認。学年ラベルを毎年一括書込しない。卒業相当は在籍終了と独立。
- 保存済み確定開催回の合成対象から、対象6・回答4・参加予定3・未回答2（回答率66.7%）、対象なし・再確認待ち・実績を別に集計。現在の名簿への参照なし。
- 開催後の訂正に理由・時点・合成操作者・変更前後・改訂を記録。訂正操作は確認付きで通常編集と別。製品統合時は既存イベント担当の訂正サービスを唯一の書込経路とし、この参考実装を別保存経路にしない。

## 関連パッケージとの接続
- `makeTenPersonRoster()` と `makeSchoolRoster()` は #7/#18/#10の合成対象投影、#14の共通連携、および#8の合成読取モデルと同じIDを使う。チーム `synthetic-team-a`、P1–10、在籍開始2026-03-01。
- #7の `ProjectRoster(teamId, startsAt, asOf)` への射影はイベント担当側で組み立て済みとし、ここでは `gradeAt` / `isActiveAt` / `RosterState` を提供する。#4の同一shellで使う純props `RosterWorkspace({initialState,on,links,onChange})` を提供。
- `HistoryWorkspace({initialSnapshot,initialCorrections,now,onCorrect,onChange})` はイベント担当の確定対象を読むUI。独立合成例だけ参考訂正関数を使用。統合時にはイベント担当の確定回と氏名/当時の分類、現在回答・再確認待ち・実績を投影し、writeは既存イベント訂正経路に一本化。
- 型、合成adapter、名簿/設定/CSV、開催回対象・回答、家族連携、統合経路は別担当のPRを接続して完成する。既存prodへの遷移・永続化・実際のDB集計/SQL計画、実運用認可、合成環境の完全受入は未実施。ここで#25/#30をクローズしない。

## 検証
- TypeScript全体、追加ESLint、追加単体28件合格。
- Mac Chromiumで名簿追加、任意グループ・分類、年度確認、CSV差分確定、300名の全体検索、履歴訂正、5画面×320/390/768/1440px横溢れなし。ページエラー0、外部リクエスト0。物理スマホ・製品Next実ページ・本番は未検証。
- Vite合成ハーネス（製品ページ性能ではない）：初期JS 183.00 kB/gzip57.92 kB、CSS9.57 kB/gzip2.51 kB、CSV分割3.97 kB/gzip2.05 kB、Papaparse分割19.50 kB/gzip7.23 kB。既存シェル/DB取得・実性能・通信要求の目標達成とは区別。
- 既存全テストは137件通過、秘密環境なしのGoogle Drive・メール・Pushの3テストsuiteがロード前に失敗。既存ベースの問題であり、実サービスの接続・資格情報補完は行わない。#3の合成用CI設定の統合後に再実行。

## 第2波：共通合成永続化への接続（合同候補 a510248 以後）

`applyRosterToStore(store, request)` は一元ワークスペースの確定commitを使用する。それまでのメモリプレビューは独立状態を試すためだけに残す。統合画面では `controlledState={workspace.roster}` と `onCommit` を渡し、本人が入力したチーム名/氏名だけから開始して共有状態を読み直す。名簿・学年・グループ・CSVの更新と、関連開催回の対象更新は `refreshWorkspaceTargets` に委任して一度のcommitに含める。実DBや別の名簿正本を使わない。再読込不明時は合成storeの確認済み値のまま、再訪/再読込し同じ操作IDで照合する。

`PersistedHistoryWorkspace` は EventRecord だけから開いた回の確定対象・当時の学年/グループ・回答・再確認待ち・訂正前後を表示する。訂正は `correctPersistedHistory`→イベント担当の `eventWorkspaceCommand` から記録し、旧FinalOccurrence/FinalCorrectionを保存しない。実績は未集計であり参加予定の回答と混同しない。

担当シナリオを共通合成ストレージの同一状態で受け入れた証跡が `src/features/attendance-roster/persisted.test.ts` にある。既存28件＋新規13件＝41件合格。

| シナリオ | 今回の合成結果 |
|---|---|
| S01 | 名前だけでチーム作成・氏名のみ10人・読み戻し。家族やグループの自動作成なし。共通ストレージ2書込 |
| S06/S08 | 複数所属・任意分類・6条件人数8/8/2/4/6/6。所属付与でstaff変更なし |
| S09 | 6/4/3/2→加入7/4/3/3、別ケース退団5/3/2/2。元回答履歴保持 |
| S10/S10b | グループ変更と開催回の対象・回答件数を同一commit。再対象化で旧回答を自動再採用しない |
| S13 | 4/1・4/2生まれ、手動学年進級、次年度0人公開→適格者追加1。現在までの在籍は変化しない |
| S14/S15 | 3回のうち開始済回6人を維持、未来2回は7＋7、延べ20。確定対象の履歴・旧回答保全。理由付き訂正だけで参加予定3→2、対象6不変 |
| S20 | 20・80・300人、初期最大50件・全体検索、同じCSV再実行0書込。51件のCSV確定は1書込、再生成storeで71人。 |
| 再訪 | 専用一時ディレクトリのJSONを別storeで4回再読込、10人、学年・複数所属・開催後履歴を共通read modelで確認 |
| 保存結果不明 | 書込後の読み戻しを合成失敗、未確定表示・読み直しまで次操作拒否。再読込後同じoperation ID再実行は変更なし |

対象画面の製品経路（DB/API/認可）、公開後の運用・実績取得、実機、性能、正式Issue完了は依然未受入。統合シェル・全23シナリオの最終結果は親の合同PR・受入報告で確認する。
