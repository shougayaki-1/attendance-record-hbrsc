# PR-ASSET-INVENTORY — Attendance Web 第2次設計承認後のDraft資産台帳

## 1. 固定した対象と採用基準

2026年12月30日のGitHub再取得。対象リポジトリ [attendance-record-hbrsc](https://github.com/shougayaki-1/attendance-record-hbrsc)。添付の承認指示 §6/§7（全325行）に従い、第2次調査の [C-reuse-inventory.md](C-reuse-inventory.md) §5 と照合した。追加の広範な再調査はしない。

- 判定基準 main [a10b833](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/a10b833d7775cfa631035349197c400fefbaabae)。GitHub compare で同SHA→main は identical、ahead/behind=0/0、差分0。固定mainとの差はなし。
- Draft #38–51 は再取得 **14/14 Open Draft、未マージ、以前のheadと14/14一致**。それ以外のPR/Issue/進行中Codexの状況は親の最新版取得を参照。
- `#38–45` GitHub PR基点表示は `efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`、`#46–51` は `982371a79f23fe9fa68cb74c1218814383e8cc3e`（#45 head）。**PR基点表示とcommon ancestorは別**。第2次比較のmainとの差分common ancestorは全14本 efdeff88。特に#50の分岐は#45の直系と決めつけない。
- Cの比較では main側23コミット、133変更ファイル。後掲の「祖先からの差分/main重複」は共通祖先以降のパス集合であり、変更文字列が同一、機能が未実装、衝突が確実、という意味ではない。最新mainと全headの差分内容を再試験していない。
- [#54](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/54)、head [1f49be1](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/1f49be1b75638eb8c7eeb4cab608fecc49a831ab) が通常業務接続を成立させた先行資産。通常Action→正規Postgres供給・保存・読戻し、#54の試験を継承。過去Draftの合成Store/旧コードで上書きしない。通常テスト・正式受入は別指標。
- 固定仕様 [#38のhead固定9ファイル](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final) の原文保全を最優先。既決内容は変更せず、Phase2での追加具体化は README/DECISION-REGISTER/MASTER-DESIGN で区別する。

採用（文書のみ）1（#38）、部分採用11（#39–44,#47–51）、参考資料1（#46）、後継へ統合1（#45）、根拠のない全廃0。**採用方針14/14策定済み。実際のマージ・PR閉鎖・ブランチ操作は本台帳では0件。** 製品機能実装はしない。

## 2. 個別台帳（非重複14件）

各PRの「差分」は、PR当時の実際のtarget基点から見える変更ファイル数（全件再取得）。「祖先差分/main重複」はCの固定比較。リンクは可変ブランチ名に依存せずhead SHAを固定。PR本文・全変更パス・base/head SHAの生スナップショットは [originals/pr-38-51-refresh.json](originals/pr-38-51-refresh.json) に保存する（元PR自体は削除しない）。

### [#38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38) — docs: Attendance Web最終設計・Issue再編・Codex引継ぎ

- 現在：Open Draft、未マージ。判定 **採用（文書のみ）**。対象工程 W0（文書の準備）。
- 基点 `main` [`efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db)、head `docs/attendance-web-final-20261230` [`5f78c7404febadc6797a0c5b253930028179e3ea`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/5f78c7404febadc6797a0c5b253930028179e3ea)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...5f78c7404febadc6797a0c5b253930028179e3ea)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38/files)。PR差分 **9件**、共通祖先以降の差分/main重複 **9/0件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#2](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/2), 既存13子Issue（#3/#4/#5/#7/#8/#9/#10/#14/#17/#18/#25/#30/#37）。
- **採用資産**：固定9文書（README、01–08）。内容を変えず `docs/attendance-web-final/` に保存。Phase2は補足・優先関係をREADMEに明記。固定仕様とIssue原文archive含む。
- **非採用資産**：製品コードを伴う#45を通じた統合、元の決定履歴の省略、内容の無断改訂は禁止。
- **他PRとの重複**：#45に同一9文書を先行統合した記録があるが、同PRはmainではない。
- **具体的整理・閉鎖の条件**：文書専用PRへの収録が唯一の採用。8文書+READMEが最新版mainから読め、完全ハッシュ/内容の照合が済んでから #38 を後継文書PRの説明付きで閉鎖候補。文書PRをmergeできない場合は#38維持。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#39](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/39) — 共通ドメイン・用途別取得契約とスタッフ担当設定（合成環境）

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W0–W1。
- 基点 `main` [`efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db)、head `dot/attendance-domain-20261230` [`af60e820776540134176f28c2f0fa2f4a173984d`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/af60e820776540134176f28c2f0fa2f4a173984d)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/af60e820776540134176f28c2f0fa2f4a173984d)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...af60e820776540134176f28c2f0fa2f4a173984d)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/39/files)。PR差分 **9件**、共通祖先以降の差分/main重複 **9/0件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#8](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/8), [#25](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/25), [#4](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/4), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`src/lib/attendance-web/contracts.ts`, `synthetic-model.test.ts`, `TeamStaffEditor.tsx`の語彙、入力状態、用途別read modelケース、スタッフ画面の構成。
- **非採用資産**：メモリ内fixture、独自の正本/データモデルを製品へ採用しない。現mainのordinary-data-boundary/data-port/PostgresSourceを保持し、参加者と運営担当の独立はD・Eによる契約と独立レビュー。
- **他PRとの重複**：contracts.tsは#40,41,42,43にも同一系共有（a026b17/82f3323）。#45で統合済み候補。
- **具体的整理・閉鎖の条件**：型の差分を#8の責任者が選別。後継Issueに参照し、独自ハーネスの実施条件と未接続を残したら閉鎖候補。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#40](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/40) — 家族共有・招待・単発回答・通知の合成UI縦スライス（#14/#9/#17）

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W2（本人連携）、W4。
- 基点 `main` [`efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db)、head `dot/attendance-family-20261230` [`317daf75c5dba73d3c5d83458408316ad60c038d`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/317daf75c5dba73d3c5d83458408316ad60c038d)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/317daf75c5dba73d3c5d83458408316ad60c038d)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...317daf75c5dba73d3c5d83458408316ad60c038d)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/40/files)。PR差分 **13件**、共通祖先以降の差分/main重複 **13/0件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#14](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/14), [#9](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/9), [#17](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/17), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`FamilyPreview.tsx`, `model.test.ts`, `s01-links.ts`、P6終了依頼と合意、単発回答、配信結果の表示・合成ブラウザケース。
- **非採用資産**：fixture / Reactメモリ・合成家族モデルを製品の永続化・権限判定・配送結果にしない。
- **他PRとの重複**：#39のcontracts.ts と#45の同一領域。#50に保存結合版、#49/#51に一部が再掲。
- **具体的整理・閉鎖の条件**：#50の独自資料と合わせ状態・ケースを後継Issueへ保全。製品の共有関係の正本は新契約に1つ。保護レビューのHOLDを維持。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#41](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/41) — 予定・閲覧と回答・複合対象の合成縦スライス (#7 #18 #10)

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W2–W3。
- 基点 `main` [`efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db)、head `dot/attendance-events-20261230` [`b33afa1d9740503f42acf8e1e4a5401a875c3b4a`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/b33afa1d9740503f42acf8e1e4a5401a875c3b4a)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/b33afa1d9740503f42acf8e1e4a5401a875c3b4a)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...b33afa1d9740503f42acf8e1e4a5401a875c3b4a)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/41/files)。PR差分 **14件**、共通祖先以降の差分/main重複 **14/0件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#7](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/7), [#18](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/18), [#10](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/10), [#30](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/30), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`occurrence-editor.tsx`, `answer-row.tsx`, `model.test.ts` と日付・公開確認・複合条件・定員/締切・再回答、S01のケース。
- **非採用資産**：新たな合成イベント/回答正本やpreviewのロジックを#54通常業務へコピーしない。現ordinary回答契約と統合の判断を先に。
- **他PRとの重複**：#39の共通型、#42の名簿model/grade/fixtures、#45、#47の再訪版、#49/#51の統合作品。
- **具体的整理・閉鎖の条件**：S01と通常UI接続のケース、対象条件や変更/繰返しのケースを後継Issueのテストへ。旧基点mainの製品へ一括マージなし。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#42](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/42) — 実装 #25/#30：名簿・学年・汎用グループ・CSV・年度と確定履歴

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W1/W3。
- 基点 `main` [`efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db)、head `dots/25-30-participants-groups-academic-year` [`6bc297015ea1706d06d68cc8ab6bbd0c3336909c`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/6bc297015ea1706d06d68cc8ab6bbd0c3336909c)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/6bc297015ea1706d06d68cc8ab6bbd0c3336909c)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...6bc297015ea1706d06d68cc8ab6bbd0c3336909c)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/42/files)。PR差分 **16件**、共通祖先以降の差分/main重複 **16/0件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#25](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/25), [#30](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/30), [#7](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/7), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`csv.ts`, `grade.ts`, `model.ts`, `history.ts`, `roster.test.ts`, `roster-workspace.tsx`, `history-workspace.tsx`の入力/検索/明示訂正。名簿20/80/300、同姓・CSV・有効日試験を選別。
- **非採用資産**：独自メモリstore、古い共通型や旧仕様結果を正本としない。現main roster-intake/roster-display/event-recordと一つの業務契約。
- **他PRとの重複**：#39共通型・#41に名簿同梱・#45・#48再訪版。
- **具体的整理・閉鎖の条件**：W1名前だけの作成後に名簿登録する画面はこの資産を部分参照。現mainの登録/読取りは上書きしない。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#43](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/43) — Attendance Web: 日常画面・共通ナビゲーション再設計と合成UI

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W1–W2。
- 基点 `main` [`efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db)、head `dot/attendance-ui-20261230` [`35cbcf1ff89d2a94ee4121a36754295a5a8c27ea`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/35cbcf1ff89d2a94ee4121a36754295a5a8c27ea)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/35cbcf1ff89d2a94ee4121a36754295a5a8c27ea)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...35cbcf1ff89d2a94ee4121a36754295a5a8c27ea)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/43/files)。PR差分 **40件**、共通祖先以降の差分/main重複 **40/12件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#4](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/4), [#5](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/5), [#25](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/25), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`context-create-actions.tsx`, `navigation.ts/.test.ts`, `list-back-link.tsx`, `team-context.tsx`, `use-list-state.ts`, `scripts/attendance-preview/navigation/smoke.cjs`、PC・スマホの共通入口/一覧条件/戻り。
- **非採用資産**：mainと重複する12ファイルを丸ごと上書きしない。旧Dashboard・旧create modalを正規画面にしない。途中のunanswered-firstは全対象検索の完成ではない。
- **他PRとの重複**：#44とのPR変更パス重複4、#45・#49の統合シェルと重複、mainの#54にも関連ファイル。
- **具体的整理・閉鎖の条件**：H Material/B画面/I退役に照合したUI片/テストを選び、W1・W2四画面の利用者確認へ。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#44](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/44) — Draft: #3/#5 Web性能基盤・初期JS・PWAの軽量化と合成CI

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W0/W5。
- 基点 `main` [`efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db)、head `dots/performance-pwa-ci-20261230` [`b957a601991074f9e671bcc552cd064939ba749f`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/b957a601991074f9e671bcc552cd064939ba749f)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/b957a601991074f9e671bcc552cd064939ba749f)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...b957a601991074f9e671bcc552cd064939ba749f)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/44/files)。PR差分 **37件**、共通祖先以降の差分/main重複 **37/10件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#3](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/3), [#5](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/5), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`scripts/perf/{measure-baseline,fixtures,assets,smoke}.mjs`, `docs/verification/performance-wave-20261230.md`, 地図/既読グラフ遅延部品、最小PWA、環境fixture修正の候補。
- **非採用資産**：既存build/CI/package/Next設定の上書き、候補時点の予算合格を現在mainの合格扱い、生成済みSWコピー、既存保護・環境の変更なし。
- **他PRとの重複**：#43変更4パス重複、#45に統合、#51は後続性能受入。mainとの10パス競合候補。
- **具体的整理・閉鎖の条件**：Fの同条件で最新製品を測り直す。JS/CSS/PWAの生成証跡と日常操作の合否を分離、CI差分は#3責任者。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#45](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/45) — Attendance Web 再設計：固定仕様と6実装の統合候補

- 現在：Open Draft、未マージ。判定 **後継へ統合**。対象工程 W0–W5参照。
- 基点 `main` [`efdeff88bdf1718d9eb1154ed523eea1ebe0c3db`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db)、head `dot/attendance-integrated-candidate-20261230` [`982371a79f23fe9fa68cb74c1218814383e8cc3e`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/982371a79f23fe9fa68cb74c1218814383e8cc3e)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/982371a79f23fe9fa68cb74c1218814383e8cc3e)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...982371a79f23fe9fa68cb74c1218814383e8cc3e)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/45/files)。PR差分 **131件**、共通祖先以降の差分/main重複 **131/21件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#2](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/2), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)（横断）および13子Issue。
- **採用資産**：合成S01、6領域の接続順と `scripts/attendance-preview/integration/` ケース、固定仕様9文書の由来、確認済み227件の歴史証跡。
- **非採用資産**：131ファイル全体、合成の保存経路、旧基点mainとの競合を採用しない。#54の通常業務接続を置換しない。
- **他PRとの重複**：#38〜44をまとめた中間候補、#46–51のtarget baseは本head。#50の祖先は例外。
- **具体的整理・閉鎖の条件**：固定headを全員の比較基点として永久に参照可能にする。親Issueと各領域へ資産を割当。子PRの閉鎖/参照保全を確認後、最後に#45を閉鎖候補。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#46](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/46) — Attendance Web：ローカル合成永続化の共通契約と再起動読戻し

- 現在：Open Draft、未マージ。判定 **参考資料**。対象工程 W0/W2/W5。
- 基点 `dot/attendance-integrated-candidate-20261230` [`982371a79f23fe9fa68cb74c1218814383e8cc3e`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/982371a79f23fe9fa68cb74c1218814383e8cc3e)、head `dot/attendance-store-20261230` [`83a652bea64b5d0649e9b040a83686936ed4f6ce`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/83a652bea64b5d0649e9b040a83686936ed4f6ce)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/83a652bea64b5d0649e9b040a83686936ed4f6ce)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...83a652bea64b5d0649e9b040a83686936ed4f6ce)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/46/files)。PR差分 **7件**、共通祖先以降の差分/main重複 **138/21件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#8](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/8), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`workspace-model.ts`, `workspace-store.test.ts`, `check-reopen.mjs`, `reopen-fixture.ts`, `docs/verification/attendance-synthetic-persistence.md` の試験意図。結果不明・再生成後の読戻し・同内容再送なし。
- **非採用資産**：`workspace-file.ts`、合成JSONの保存契約、localStorageを製品正本にしない。#54の通常Postgres再起動試験を回帰の基準に。
- **他PRとの重複**：#49/#51に同じ7ファイルが載る。#47、#48、#50にもstore/共有モデル依存あり。
- **具体的整理・閉鎖の条件**：試験ケース/証跡を正規環境の再訪試験へ接続する後継Issueを明記。ファイルそのものは合成参考資産として保存。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#47](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/47) — 予定・回答の共有合成保存と再訪時読戻し (#7 #10 #18)

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W2–W3。
- 基点 `dot/attendance-integrated-candidate-20261230` [`982371a79f23fe9fa68cb74c1218814383e8cc3e`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/982371a79f23fe9fa68cb74c1218814383e8cc3e)、head `dot/attendance-events-persistence-20261230` [`4562a2a2ede41d819f2e3cc749f1f0546f326535`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/4562a2a2ede41d819f2e3cc749f1f0546f326535)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/4562a2a2ede41d819f2e3cc749f1f0546f326535)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...4562a2a2ede41d819f2e3cc749f1f0546f326535)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/47/files)。PR差分 **9件**、共通祖先以降の差分/main重複 **136/21件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#7](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/7), [#10](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/10), [#18](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/18), [#30](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/30), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`persisted.test.ts`, `dates.ts`, `PERSISTENCE.md`, `model.ts`の再回答・公開・締切・変更中止・再対象化・再訪試験、dirty-state接続点。
- **非採用資産**：`eventWorkspaceCommand`/`refreshWorkspaceTargets` の合成Store保存を製品へ直接移植しない。#54の回答・読戻しと日付/入力を選別。
- **他PRとの重複**：#46 store 重複、#48/#50にイベント依存、#49変更集合に9/9含まれる（同一実装保証ではない）。
- **具体的整理・閉鎖の条件**：日常/開催回の正規データ契約・画面D/B、Gの例外、Jの受入へ接続し、小さな差分/試験のみ再利用。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#48](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/48) — 第2波 #25/#30：共通合成永続化で名簿・年度・確定履歴を連結

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W1/W3。
- 基点 `dot/attendance-integrated-candidate-20261230` [`982371a79f23fe9fa68cb74c1218814383e8cc3e`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/982371a79f23fe9fa68cb74c1218814383e8cc3e)、head `dot/attendance-roster-persistence-20261230` [`fb476e6b28025453a279ffbd8089b23b0f11cc1a`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/fb476e6b28025453a279ffbd8089b23b0f11cc1a)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/fb476e6b28025453a279ffbd8089b23b0f11cc1a)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...fb476e6b28025453a279ffbd8089b23b0f11cc1a)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/48/files)。PR差分 **15件**、共通祖先以降の差分/main重複 **139/21件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#25](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/25), [#30](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/30), [#7](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/7), [#10](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/10), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`persisted.ts/.test.ts`, `persisted-history.ts`, `persisted-history-workspace.tsx`のCSV差分、20/80/300人、年度比較、未来対象、確定履歴の同一状態再訪ケース。
- **非採用資産**：共通合成storeの二重更新、旧gradeや当時データの正本を並設しない。mainの名簿登録/読みと確定記録構造を使う。
- **他PRとの重複**：#46の3パス、#47の5パス、#49/#51に15/15変更パスを含む。
- **具体的整理・閉鎖の条件**：純粋業務テストを#25/#30の正規業務へ。後継IssueでCSV/名簿/年度/訂正の担当を分けつつ同じ正本を明記。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#49](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/49) — 合成統合ワークスペース：日常画面と永続状態を一体化

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W1–W2/W4。
- 基点 `dot/attendance-integrated-candidate-20261230` [`982371a79f23fe9fa68cb74c1218814383e8cc3e`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/982371a79f23fe9fa68cb74c1218814383e8cc3e)、head `dot/attendance-workspace-20261230` [`2b422159e02c2f43ec0f5ec317def2767538717d`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/2b422159e02c2f43ec0f5ec317def2767538717d)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/2b422159e02c2f43ec0f5ec317def2767538717d)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...2b422159e02c2f43ec0f5ec317def2767538717d)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/49/files)。PR差分 **35件**、共通祖先以降の差分/main重複 **156/21件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#4](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/4), [#5](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/5), [#25](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/25), [#14](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/14), [#18](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/18), [#10](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/10), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`src/features/attendance-workspace/{Workspace.tsx,routes.ts,routes.test.ts,workspace.module.css}`、統合UIの合成 `integration/smoke.cjs` と画面構成/履歴/幅検証。
- **非採用資産**：試験用利用者選択、単一合成チーム、ファイル・browser store、旧シェル全体を製品へ持込まない。#54製品ルートと別のWorkspaceを作らない。
- **他PRとの重複**：#46 7/7、#47 9/9、#48 15/15変更集合を含む。#50の9パスのみ共有（5独自ファイルは入っていない）。#51は35/35パス包含。
- **具体的整理・閉鎖の条件**：画面ID/ルート・共通Materialの要求に沿いUI片の価値を選ぶ。W2の四画面確認に活用。#50独自assetsを別保全。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#50](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/50) — 家族・単発回答・通知の共通合成ワークスペース永続化（#14/#9/#17）

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W2/W4。
- 基点 `dot/attendance-integrated-candidate-20261230` [`982371a79f23fe9fa68cb74c1218814383e8cc3e`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/982371a79f23fe9fa68cb74c1218814383e8cc3e)、head `dot/attendance-family-persistence-20261230` [`641445226e638c35cf5704d9981657515a347ac6`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/641445226e638c35cf5704d9981657515a347ac6)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/641445226e638c35cf5704d9981657515a347ac6)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...641445226e638c35cf5704d9981657515a347ac6)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/50/files)。PR差分 **14件**、共通祖先以降の差分/main重複 **130/21件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#14](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/14), [#9](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/9), [#17](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/17), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：`PersistedFamilyScreen.tsx`, `persisted-family.ts/.test.ts`, `preview/family/persisted-browser-smoke.cjs`, `preview/family/README.md`, 独自の単発回答/P6/配送・再訪ケース。
- **非採用資産**：合成の家族保存、実行可能な通知/権限正本とみなさない。送信/運用保護を今回の対象にしない。
- **他PRとの重複**：#45と分岐（以前の比較ではa510248共通祖先、+5/-2）。#49との変更集合の共通9、独自5はREADME、persisted-browser-smoke.cjs, persisted-main.tsx, persisted.html, vite.config.ts。
- **具体的整理・閉鎖の条件**：#49に全成果があるという判断で閉鎖しない。5パス含む固有ケースを#14/#9/#17へリンク。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

### [#51](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/51) — [#3/#5/#37] 合成合同版の独立性能受入・通常CI計測

- 現在：Open Draft、未マージ。判定 **部分採用**。対象工程 W0/W5。
- 基点 `dot/attendance-integrated-candidate-20261230` [`982371a79f23fe9fa68cb74c1218814383e8cc3e`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/982371a79f23fe9fa68cb74c1218814383e8cc3e)、head `dot/attendance-perf-acceptance-20261230` [`950d007d5fc4048cea5e0dcaab0786c2e5eda893`](https://github.com/shougayaki-1/attendance-record-hbrsc/commit/950d007d5fc4048cea5e0dcaab0786c2e5eda893)。
- [HEAD固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/950d007d5fc4048cea5e0dcaab0786c2e5eda893)・[比較差分固定リンク](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...950d007d5fc4048cea5e0dcaab0786c2e5eda893)・[変更一覧](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/51/files)。PR差分 **44件**、共通祖先以降の差分/main重複 **163/21件**。mainにPRとして未反映。先行mainとの機能部分重複は採用時に個別判定。
- 後継Issue：[#3](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/3), [#5](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/5), [#37](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)。
- **採用資産**：独自9パスの計測・証跡・CI差分（e8f9176）；`scripts/perf/{verify-workspace.mjs,workspace-browser.mjs,workspace-cohort.ts,workspace-fixtures.ts,workspace-measure.ts,public-offline-smoke.mjs,README.md}`, `docs/verification/attendance-workspace-performance.md`, `.github/workflows/web-ci.yml`。
- **非採用資産**：残35ファイルを再統合、旧予算結果を製品結果扱い、合成JSON/静的操作の数値をDB/API/本番性能と同一視しない。オフライン遷移は未達を維持。
- **他PRとの重複**：#49 35/35＋独自9、#44性能環境に続く。最新main既存CIを上書きせず差分選別。
- **具体的整理・閉鎖の条件**：#3の基盤担当が新mainに合わせ必要部分、#5の性能と#37の正式受入を接続する。個別試験の測定条件/未達を後継Issueから参照。
- 保全先：上記固定head/差分、PR本文・コメント・試験資料の元PR、台帳付録の変更パス、後継Issueへの資産参照。必要なテストは本実装時に正規環境内で選択して再実行。閉鎖前に§4を全て確認する。

## 3. 重複を取り除く責任と採用順序

| 一つだけの責任 | 旧PRの重複 | 優先する製品資産・引継ぎ |
|---|---|---|
| #8 正規値・read/write境界 | #39のcontracts.tsは #40,41,42,43に伝播。#46共通合成Storeが後続5PRに各々含まれる。 | #54・現mainのordinary-data-boundary/data-port/PostgresSourceを維持し、DとDECISION-REGISTERで不足を決定。合成Storeの移植・独自正本・重複cherry-pick禁止。 |
| #25/#30 名簿・年度・確定履歴 | #42→#41/#45→#48→#49/#51 | #25の名簿、#30の年度/履歴の正本は共通契約。複合条件・参加者状態の更新と結果の再読を一貫させる。 |
| #7/#18/#10 予定・対象・回答 | #41→#45→#47→#49/#51、#48/#50も同ファイルを含む | #54の製品Actionと既存回答読戻し。純粋値/入力/ケースを選別し、UI経路ごとに保存を作らない。 |
| #4 UI・シェル | #43→#45→#49/#51 | B/H/IとW1/W2のユーザーUI確認。旧フォームや試験用の利用者切替にフォールバックしない。 |
| #14/#9/#17 共有・単発回答・配信 | #40→#50→#49に9パスのみ共有→#51 | #50固有5パスは#49に含まれず必ず別参照。実データ/実配送/保護レビューの対象を切り分け。 |
| #3/#5/#37 試験・性能 | #44→#45→#51（#49の35パス全て＋独自9） | 現mainのCI・試験基盤を優先し、F/Jに則り新製品で再測定。静的合成操作を製品API/正式受入と同一視しない。 |

数値は再取得した変更ファイル名集合の共通数（#46↔#49=7, #47↔#49=9, #48↔#49=15, #49↔#50=9, #49↔#51=35）。**重複したパス ≠ 同内容、試験合格、製品への反映。** #50は#45との分岐関係もあるため、最新・最大PRを採用して他の証拠を廃棄する判断は不可。

## 4. 実際のDraft閉鎖前のゲート（順番を守る）

1. 最新main、#38–51のbase/head/stateを再確認。対象headやPR状態が変更されていれば停止し、追加分だけ差分台帳を更新する。
2. #38の固定文書9ファイル（原始README、01–08含む）を文書専用PRに収録し、元headの内容・リンク・決定と照合。文書専用PRがmainに統合され、mainを通常取得して読めることを確認。旧#38は後継PR/統合SHAを示し参照を確保するまではOpen Draft維持。
3. 親Issue #2、各子Issueにこの台帳の具体PR番号・資産名・固定head・試験意図・非採用範囲を載せる。既存Issue原文・決定履歴も保存。
4. 原始PRのメタデータと全変更パス（添付JSON）を文書と一緒に保全、GitHubの元PR・fixed head・比較差分・採用資料へのリンクが有効であることを再確認。必要な資産が通常取得で参照不能ならそのPRを閉鎖しない。次の正式実装由来の試験は別段階。今回「正式受入完了」を宣言しない。
5. #39–44、#46–51 を各後継Issueに資産があることを確認したものだけ「参考資産を保全して後継実装へ移管」の理由で閉鎖候補。#45は子PRの基点として最後に扱う。#38も上記文書統合完了後だけ。**どれも実装完了による閉鎖ではない。** ゲートを満たさない場合はOpen Draft継続＋具体的残件記録。
6. ブランチ削除、履歴改変、force push、製品PRのマージは禁止。閉鎖後も元PR・SHA・差分・試験・資料のリンクが到達できることを読み取り確認。必要なら残件保全のためDraft維持。実装開始は別指示から。

本台帳の保存は将来の判断根拠であり、製品環境・DB・本番・設定・認証等の変更を意味しない。

## 付録：再取得した全変更パス

元PRに変更として列挙されたパスをそのまま保存。削除ファイルも含む。生存・削除・差分の内容は各PRの固定base/head比較リンクから参照する。個別blobリンクの存在を仮定しない。

### PR #38 （9件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...5f78c7404febadc6797a0c5b253930028179e3ea)

```text
docs/attendance-web-final/01-product.md
docs/attendance-web-final/02-technical.md
docs/attendance-web-final/03-ui.md
docs/attendance-web-final/04-performance.md
docs/attendance-web-final/05-issue-plan.md
docs/attendance-web-final/06-roadmap-acceptance.md
docs/attendance-web-final/07-codex-prompt.md
docs/attendance-web-final/08-original-issues-archive.md
docs/attendance-web-final/README.md
```

### PR #39 （9件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/af60e820776540134176f28c2f0fa2f4a173984d) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...af60e820776540134176f28c2f0fa2f4a173984d)

```text
scripts/attendance-preview/team-staff/README.md
scripts/attendance-preview/team-staff/index.html
scripts/attendance-preview/team-staff/main.tsx
src/features/attendance-preview/team-staff/TeamStaffEditor.tsx
src/lib/attendance-web/README.md
src/lib/attendance-web/contracts.ts
src/lib/attendance-web/synthetic-fixture.ts
src/lib/attendance-web/synthetic-model.test.ts
src/lib/attendance-web/synthetic-model.ts
```

### PR #40 （13件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/317daf75c5dba73d3c5d83458408316ad60c038d) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...317daf75c5dba73d3c5d83458408316ad60c038d)

```text
preview/family/.gitignore
preview/family/README.md
preview/family/browser-smoke.cjs
preview/family/index.html
preview/family/main.tsx
preview/family/vite.config.ts
src/features/attendance-preview/family/FamilyPreview.tsx
src/features/attendance-preview/family/family-preview.module.css
src/features/attendance-preview/family/fixture.ts
src/features/attendance-preview/family/model.test.ts
src/features/attendance-preview/family/model.ts
src/features/attendance-preview/family/s01-links.ts
src/lib/attendance-web/contracts.ts
```

### PR #41 （14件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/b33afa1d9740503f42acf8e1e4a5401a875c3b4a) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...b33afa1d9740503f42acf8e1e4a5401a875c3b4a)

```text
scripts/attendance-events-preview/README.md
scripts/attendance-events-preview/index.html
scripts/attendance-events-preview/main.tsx
scripts/attendance-events-preview/vite.config.ts
src/features/attendance-preview/events/answer-row.tsx
src/features/attendance-preview/events/fixtures.ts
src/features/attendance-preview/events/model.test.ts
src/features/attendance-preview/events/model.ts
src/features/attendance-preview/events/occurrence-editor.tsx
src/features/attendance-preview/events/workflow-preview.tsx
src/features/attendance-roster/fixtures.ts
src/features/attendance-roster/grade.ts
src/features/attendance-roster/model.ts
src/lib/attendance-web/contracts.ts
```

### PR #42 （16件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/6bc297015ea1706d06d68cc8ab6bbd0c3336909c) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...6bc297015ea1706d06d68cc8ab6bbd0c3336909c)

```text
preview/roster/.gitignore
preview/roster/README.md
preview/roster/browser-smoke.cjs
preview/roster/index.html
preview/roster/main.tsx
preview/roster/style.css
preview/roster/vite.config.ts
src/features/attendance-roster/csv.ts
src/features/attendance-roster/fixtures.ts
src/features/attendance-roster/grade.ts
src/features/attendance-roster/history-workspace.tsx
src/features/attendance-roster/history.ts
src/features/attendance-roster/model.ts
src/features/attendance-roster/roster-workspace.tsx
src/features/attendance-roster/roster.test.ts
src/lib/attendance-web/contracts.ts
```

### PR #43 （40件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/35cbcf1ff89d2a94ee4121a36754295a5a8c27ea) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...35cbcf1ff89d2a94ee4121a36754295a5a8c27ea)

```text
docs/attendance-web-final/ui-implementation-wave1.md
scripts/attendance-preview/navigation/index.html
scripts/attendance-preview/navigation/main.tsx
scripts/attendance-preview/navigation/preview.css
scripts/attendance-preview/navigation/smoke.cjs
src/app/_components/dashboard-events-client.tsx
src/app/_components/dashboard-events.tsx
src/app/_components/team-event-list.tsx
src/app/_components/team-member-list.tsx
src/app/events/[id]/page.tsx
src/app/events/events-client.tsx
src/app/events/page.tsx
src/app/information/[id]/page.tsx
src/app/information/information-client.tsx
src/app/information/page.tsx
src/app/page.tsx
src/app/settings/account-tab.tsx
src/app/settings/page.tsx
src/app/settings/settings-client.tsx
src/app/teams/[id]/layout.tsx
src/app/teams/page.tsx
src/components/announcement-card.tsx
src/components/app-shell.tsx
src/components/context-create-actions.tsx
src/components/global-create-event-dialog.tsx
src/components/global-create-info-dialog.tsx
src/components/mobile-header.tsx
src/components/mobile-nav.tsx
src/components/sidebar-content.tsx
src/components/team-nav.tsx
src/features/attendance-navigation/NavigationPreview.tsx
src/features/attendance-navigation/fixture.ts
src/features/attendance-navigation/list-back-link.tsx
src/features/attendance-navigation/navigation.test.ts
src/features/attendance-navigation/navigation.ts
src/features/attendance-navigation/preview-model.test.ts
src/features/attendance-navigation/preview-model.ts
src/features/attendance-navigation/team-context.tsx
src/features/attendance-navigation/use-list-state.ts
src/lib/attendance-web/contracts.ts
```

### PR #44 （37件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/b957a601991074f9e671bcc552cd064939ba749f) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...b957a601991074f9e671bcc552cd064939ba749f)

```text
.github/workflows/web-ci.yml
.gitignore
docs/verification/performance-wave-20261230.md
next.config.ts
package-lock.json
package.json
public/public/offline-shell.html
public/sw.js
public/sw.js.map
public/swe-worker-5c72df51bb1f6ee0.js
public/swe-worker-5c72df51bb1f6ee0.js.map
public/workbox-f1770938.js
public/workbox-f1770938.js.map
scripts/perf/README.md
scripts/perf/assets.mjs
scripts/perf/fixture-test.mjs
scripts/perf/fixtures.mjs
scripts/perf/font-fixture.cjs
scripts/perf/measure-baseline.mjs
scripts/perf/run-local.mjs
scripts/perf/smoke.mjs
src/app/events/[id]/attendance-list.tsx
src/app/events/[id]/edit-event-dialog.tsx
src/app/events/[id]/page.tsx
src/app/events/event-detail-view.tsx
src/app/globals.css
src/app/information/[id]/lazy-read-stats.tsx
src/app/information/[id]/page.tsx
src/app/layout.tsx
src/app/teams/[id]/settings/template-tab.tsx
src/components/create-event-form.tsx
src/components/global-create-event-dialog.tsx
src/components/global-create-info-dialog.tsx
src/components/lazy-location-picker.tsx
src/components/mobile-create-fab.tsx
src/lib/google-drive.test.ts
tailwind.config.ts
```

### PR #45 （131件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/982371a79f23fe9fa68cb74c1218814383e8cc3e) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db...982371a79f23fe9fa68cb74c1218814383e8cc3e)

```text
.github/workflows/web-ci.yml
.gitignore
docs/attendance-web-final/01-product.md
docs/attendance-web-final/02-technical.md
docs/attendance-web-final/03-ui.md
docs/attendance-web-final/04-performance.md
docs/attendance-web-final/05-issue-plan.md
docs/attendance-web-final/06-roadmap-acceptance.md
docs/attendance-web-final/07-codex-prompt.md
docs/attendance-web-final/08-original-issues-archive.md
docs/attendance-web-final/README.md
docs/attendance-web-final/ui-implementation-wave1.md
docs/verification/performance-wave-20261230.md
next.config.ts
package-lock.json
package.json
preview/family/.gitignore
preview/family/README.md
preview/family/browser-smoke.cjs
preview/family/index.html
preview/family/main.tsx
preview/family/vite.config.ts
preview/roster/.gitignore
preview/roster/README.md
preview/roster/browser-smoke.cjs
preview/roster/index.html
preview/roster/main.tsx
preview/roster/style.css
preview/roster/vite.config.ts
public/public/offline-shell.html
public/sw.js
public/sw.js.map
public/swe-worker-5c72df51bb1f6ee0.js
public/swe-worker-5c72df51bb1f6ee0.js.map
public/workbox-f1770938.js
public/workbox-f1770938.js.map
scripts/attendance-events-preview/README.md
scripts/attendance-events-preview/index.html
scripts/attendance-events-preview/main.tsx
scripts/attendance-events-preview/vite.config.ts
scripts/attendance-preview/integration/index.html
scripts/attendance-preview/integration/main.tsx
scripts/attendance-preview/navigation/index.html
scripts/attendance-preview/navigation/main.tsx
scripts/attendance-preview/navigation/preview.css
scripts/attendance-preview/navigation/smoke.cjs
scripts/attendance-preview/team-staff/README.md
scripts/attendance-preview/team-staff/index.html
scripts/attendance-preview/team-staff/main.tsx
scripts/perf/README.md
scripts/perf/assets.mjs
scripts/perf/fixture-test.mjs
scripts/perf/fixtures.mjs
scripts/perf/font-fixture.cjs
scripts/perf/measure-baseline.mjs
scripts/perf/run-local.mjs
scripts/perf/smoke.mjs
src/app/_components/dashboard-events-client.tsx
src/app/_components/dashboard-events.tsx
src/app/_components/team-event-list.tsx
src/app/_components/team-member-list.tsx
src/app/events/[id]/attendance-list.tsx
src/app/events/[id]/edit-event-dialog.tsx
src/app/events/[id]/page.tsx
src/app/events/event-detail-view.tsx
src/app/events/events-client.tsx
src/app/events/page.tsx
src/app/globals.css
src/app/information/[id]/lazy-read-stats.tsx
src/app/information/[id]/page.tsx
src/app/information/information-client.tsx
src/app/information/page.tsx
src/app/layout.tsx
src/app/page.tsx
src/app/settings/account-tab.tsx
src/app/settings/page.tsx
src/app/settings/settings-client.tsx
src/app/teams/[id]/layout.tsx
src/app/teams/[id]/settings/template-tab.tsx
src/app/teams/page.tsx
src/components/announcement-card.tsx
src/components/app-shell.tsx
src/components/context-create-actions.tsx
src/components/create-event-form.tsx
src/components/global-create-event-dialog.tsx
src/components/global-create-info-dialog.tsx
src/components/lazy-location-picker.tsx
src/components/mobile-create-fab.tsx
src/components/mobile-header.tsx
src/components/mobile-nav.tsx
src/components/sidebar-content.tsx
src/components/team-nav.tsx
src/features/attendance-integration/s01.test.ts
src/features/attendance-integration/s01.ts
src/features/attendance-navigation/NavigationPreview.tsx
src/features/attendance-navigation/fixture.ts
src/features/attendance-navigation/list-back-link.tsx
src/features/attendance-navigation/navigation.test.ts
src/features/attendance-navigation/navigation.ts
src/features/attendance-navigation/preview-model.test.ts
src/features/attendance-navigation/preview-model.ts
src/features/attendance-navigation/team-context.tsx
src/features/attendance-navigation/use-list-state.ts
src/features/attendance-preview/events/answer-row.tsx
src/features/attendance-preview/events/fixtures.ts
src/features/attendance-preview/events/model.test.ts
src/features/attendance-preview/events/model.ts
src/features/attendance-preview/events/occurrence-editor.tsx
src/features/attendance-preview/events/workflow-preview.tsx
src/features/attendance-preview/family/FamilyPreview.tsx
src/features/attendance-preview/family/family-preview.module.css
src/features/attendance-preview/family/fixture.ts
src/features/attendance-preview/family/model.test.ts
src/features/attendance-preview/family/model.ts
src/features/attendance-preview/family/s01-links.ts
src/features/attendance-preview/team-staff/TeamStaffEditor.tsx
src/features/attendance-roster/csv.ts
src/features/attendance-roster/fixtures.ts
src/features/attendance-roster/grade.ts
src/features/attendance-roster/history-workspace.tsx
src/features/attendance-roster/history.ts
src/features/attendance-roster/model.ts
src/features/attendance-roster/roster-workspace.tsx
src/features/attendance-roster/roster.test.ts
src/lib/attendance-web/README.md
src/lib/attendance-web/contracts.ts
src/lib/attendance-web/synthetic-fixture.ts
src/lib/attendance-web/synthetic-model.test.ts
src/lib/attendance-web/synthetic-model.ts
src/lib/google-drive.test.ts
tailwind.config.ts
```

### PR #46 （7件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/83a652bea64b5d0649e9b040a83686936ed4f6ce) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...83a652bea64b5d0649e9b040a83686936ed4f6ce)

```text
docs/verification/attendance-synthetic-persistence.md
scripts/attendance-preview/persistence/check-reopen.mjs
scripts/attendance-preview/persistence/reopen-fixture.ts
src/features/attendance-integration/workspace-file.ts
src/features/attendance-integration/workspace-model.ts
src/features/attendance-integration/workspace-store.test.ts
src/features/attendance-integration/workspace-store.ts
```

### PR #47 （9件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/4562a2a2ede41d819f2e3cc749f1f0546f326535) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...4562a2a2ede41d819f2e3cc749f1f0546f326535)

```text
scripts/attendance-events-preview/PERSISTENCE.md
src/features/attendance-integration/workspace-store.ts
src/features/attendance-preview/events/answer-row.tsx
src/features/attendance-preview/events/dates.ts
src/features/attendance-preview/events/model.ts
src/features/attendance-preview/events/occurrence-editor.tsx
src/features/attendance-preview/events/persisted.test.ts
src/features/attendance-preview/events/persisted.ts
src/features/attendance-preview/events/workflow-preview.tsx
```

### PR #48 （15件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/fb476e6b28025453a279ffbd8089b23b0f11cc1a) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...fb476e6b28025453a279ffbd8089b23b0f11cc1a)

```text
preview/roster/README.md
src/features/attendance-integration/workspace-file.ts
src/features/attendance-integration/workspace-model.ts
src/features/attendance-integration/workspace-store.ts
src/features/attendance-preview/events/answer-row.tsx
src/features/attendance-preview/events/model.ts
src/features/attendance-preview/events/occurrence-editor.tsx
src/features/attendance-preview/events/persisted.ts
src/features/attendance-roster/fixtures.ts
src/features/attendance-roster/model.ts
src/features/attendance-roster/persisted-history-workspace.tsx
src/features/attendance-roster/persisted-history.ts
src/features/attendance-roster/persisted.test.ts
src/features/attendance-roster/persisted.ts
src/features/attendance-roster/roster-workspace.tsx
```

### PR #49 （35件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/2b422159e02c2f43ec0f5ec317def2767538717d) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...2b422159e02c2f43ec0f5ec317def2767538717d)

```text
docs/attendance-web-final/ui-persisted-workspace.md
docs/verification/attendance-synthetic-persistence.md
preview/roster/README.md
scripts/attendance-events-preview/PERSISTENCE.md
scripts/attendance-preview/integration/main.tsx
scripts/attendance-preview/integration/smoke.cjs
scripts/attendance-preview/integration/vite.config.ts
scripts/attendance-preview/persistence/check-reopen.mjs
scripts/attendance-preview/persistence/reopen-fixture.ts
src/features/attendance-integration/workspace-file.ts
src/features/attendance-integration/workspace-model.ts
src/features/attendance-integration/workspace-store.test.ts
src/features/attendance-integration/workspace-store.ts
src/features/attendance-preview/events/answer-row.tsx
src/features/attendance-preview/events/dates.ts
src/features/attendance-preview/events/model.ts
src/features/attendance-preview/events/occurrence-editor.tsx
src/features/attendance-preview/events/persisted.test.ts
src/features/attendance-preview/events/persisted.ts
src/features/attendance-preview/events/workflow-preview.tsx
src/features/attendance-preview/family/PersistedFamilyScreen.tsx
src/features/attendance-preview/family/family-preview.module.css
src/features/attendance-preview/family/persisted-family.test.ts
src/features/attendance-preview/family/persisted-family.ts
src/features/attendance-roster/fixtures.ts
src/features/attendance-roster/model.ts
src/features/attendance-roster/persisted-history-workspace.tsx
src/features/attendance-roster/persisted-history.ts
src/features/attendance-roster/persisted.test.ts
src/features/attendance-roster/persisted.ts
src/features/attendance-roster/roster-workspace.tsx
src/features/attendance-workspace/Workspace.tsx
src/features/attendance-workspace/routes.test.ts
src/features/attendance-workspace/routes.ts
src/features/attendance-workspace/workspace.module.css
```

### PR #50 （14件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/641445226e638c35cf5704d9981657515a347ac6) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...641445226e638c35cf5704d9981657515a347ac6)

```text
preview/family/README.md
preview/family/persisted-browser-smoke.cjs
preview/family/persisted-main.tsx
preview/family/persisted.html
preview/family/vite.config.ts
src/features/attendance-integration/workspace-store.ts
src/features/attendance-preview/events/answer-row.tsx
src/features/attendance-preview/events/model.ts
src/features/attendance-preview/events/occurrence-editor.tsx
src/features/attendance-preview/events/persisted.ts
src/features/attendance-preview/family/PersistedFamilyScreen.tsx
src/features/attendance-preview/family/family-preview.module.css
src/features/attendance-preview/family/persisted-family.test.ts
src/features/attendance-preview/family/persisted-family.ts
```

### PR #51 （44件）

[固定tree](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/950d007d5fc4048cea5e0dcaab0786c2e5eda893) / [基点・head固定差分](https://github.com/shougayaki-1/attendance-record-hbrsc/compare/982371a79f23fe9fa68cb74c1218814383e8cc3e...950d007d5fc4048cea5e0dcaab0786c2e5eda893)

```text
.github/workflows/web-ci.yml
docs/attendance-web-final/ui-persisted-workspace.md
docs/verification/attendance-synthetic-persistence.md
docs/verification/attendance-workspace-performance.md
preview/roster/README.md
scripts/attendance-events-preview/PERSISTENCE.md
scripts/attendance-preview/integration/main.tsx
scripts/attendance-preview/integration/smoke.cjs
scripts/attendance-preview/integration/vite.config.ts
scripts/attendance-preview/persistence/check-reopen.mjs
scripts/attendance-preview/persistence/reopen-fixture.ts
scripts/perf/README.md
scripts/perf/public-offline-smoke.mjs
scripts/perf/verify-workspace.mjs
scripts/perf/workspace-browser.mjs
scripts/perf/workspace-cohort.ts
scripts/perf/workspace-fixtures.ts
scripts/perf/workspace-measure.ts
src/features/attendance-integration/workspace-file.ts
src/features/attendance-integration/workspace-model.ts
src/features/attendance-integration/workspace-store.test.ts
src/features/attendance-integration/workspace-store.ts
src/features/attendance-preview/events/answer-row.tsx
src/features/attendance-preview/events/dates.ts
src/features/attendance-preview/events/model.ts
src/features/attendance-preview/events/occurrence-editor.tsx
src/features/attendance-preview/events/persisted.test.ts
src/features/attendance-preview/events/persisted.ts
src/features/attendance-preview/events/workflow-preview.tsx
src/features/attendance-preview/family/PersistedFamilyScreen.tsx
src/features/attendance-preview/family/family-preview.module.css
src/features/attendance-preview/family/persisted-family.test.ts
src/features/attendance-preview/family/persisted-family.ts
src/features/attendance-roster/fixtures.ts
src/features/attendance-roster/model.ts
src/features/attendance-roster/persisted-history-workspace.tsx
src/features/attendance-roster/persisted-history.ts
src/features/attendance-roster/persisted.test.ts
src/features/attendance-roster/persisted.ts
src/features/attendance-roster/roster-workspace.tsx
src/features/attendance-workspace/Workspace.tsx
src/features/attendance-workspace/routes.test.ts
src/features/attendance-workspace/routes.ts
src/features/attendance-workspace/workspace.module.css
```

