# 再編前のIssue本文アーカイブ

2026-12-30、再編実行前の公開GitHub Issue本文を保全。旧仕様を復活させるための資料ではない。新仕様はREADMEおよび05を参照。元Issueそのものも削除しない。

## [#2 【全体計画】保護者・コーチ・運営の画面再設計とアプリ全体の軽量化](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/2)

## 目指す利用体験

- 保護者は、未回答の子をその場で回答し、終わったら次の集合時刻と場所を確認できる。
- コーチは、日付から練習を開き、対象と人数を確かめて公開・変更・連絡できる。
- 運営は、選手名から家族連携や所属の問題を解決し、年度更新では変更点と例外だけを確認できる。

[調査時の main（efdeff88）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db) を基準に、Next.js・Supabase・SwiftUI の既存実装を活かす。画面に最初に見せる情報、初回に取得するデータ、保存後に更新する範囲を一緒に設計する。

## 共通の判断基準

- 最初に「誰の・いつの・何をするか」が分かるようにする。強調する主操作は原則1つ。回答の選択肢は同格にする。手順の長文、重複した件数カード、飾りのバッジ・グラフは置かない。
- 変更・中止、情報の共有先、配信先、締切、未保存・失敗は判断に必要な箇所で明示する。成功したか不明な操作を完了扱いにしない。
- 出欠は開催回と選手ごと。通知の確認は選手・家庭・通知可能な家庭を分ける。配信範囲、名簿の編集、遅刻早退時刻の閲覧を独立して判定する。
- 家族・チーム・年度・権限が切り替わったら前の範囲の情報を残さない。技術的な権限判定を画面の出し分けだけで済ませない。
- 合意した運用を各項目の受入条件に記載する。試作の初期値や性能目標は検証用。未確定の運用を固定値として導入しない。

## 進め方

実装・検証は **35件**（P0 14件、P1 17件、P2 4件）。P0は共通の前提やデータ・権限の整合に関わる項目、P1は主要な利用フロー、P2は補助機能と追加最適化。実際の順序は各Issue冒頭の前提を優先する。

1. **まず着手**　#3 で比較条件を固定する。#4 の操作導線と #7 の対象者判定は並行して進められる。次に #5 と #6 で初期表示と事前取得を分けて改善する。
2. **合同練習1件でつなぐ**　#8 の配信許可と #9 の閲覧範囲を分け、#10・#11 で家族の回答、#16 でコーチの名簿、#17・#22 で手動連絡まで確認する。
3. **複数回・複数家庭に広げる**　作成・繰り返し・変更・中止と配信管理をつなぐ。運営側は #25 から登録と家族連携、#29 から班の差分処理を進め、#30 で年度境界を合わせる。
4. **両クライアントを照合**　#34・#35 でiOSに反映。#37 の試験は先に用意し、最後に旧データ・権限・配送の整合と実機性能を再確認する。

## 作業一覧

各Issueに実装範囲、受入チェックリスト、調査時のコードへのリンクを記載。画面固有の軽量化は、その画面の受入条件に含めた。

### 共通基盤・初期表示（6件）

- [ ] #3　性能計測を自動化し、初期表示・回答保存・一括処理の退行を検出する（P0）
- [ ] #4　共通UIを整理し、家族・コーチ・運営の入口と戻り先を分ける（P0）
- [ ] #5　初期JavaScriptから作成フォーム・地図・出欠グラフを切り離す（P0）
- [ ] #6　PWAの事前取得を絞り、ログアウト時・オフライン復帰時の動作を直す（P0）
- [ ] #7　開催回ごとの参加対象者を共通化し、回答・名簿・配信・統計の分母を揃える（P0）
- [ ] #8　運営がスタッフごとに全体一斉・学年別・班別の配信権限を独立設定できるようにする（P0）

### 保護者・家族（7件）

- [ ] #9　回答リンクは本人分に限定し、「みんなの出欠」は対象家庭に3項目だけ返す（P0）
- [ ] #10　初回の出席・欠席を1タップで保存し、変更と備考は選手ごとに編集する（P0）
- [ ] #11　保護者ホームは未回答を先頭にし、回答後は次の集合時刻・場所に切り替える（P0）
- [ ] #12　予定一覧・カレンダー・詳細をつなぎ、表示中の期間だけ取得する（P1）
- [ ] #13　お知らせは重要・未読・すべてで探せるようにし、変更と中止を予定へつなぐ（P1）
- [ ] #14　家族画面で子どもの追加、保護者の招待、通知先の登録を分ける（P1）
- [ ] #15　WebとiOSのリアルタイム更新を、表示中の予定・選手・配信に絞る（P1）

### コーチ・予定と配信（9件）

- [ ] #16　コーチは日付から予定を開き、回答数・未回答・遅刻早退を確認できるようにする（P1）
- [ ] #17　公開と通知配送を分離し、家庭別の一括処理・重複防止・再試行を共通化する（P0）
- [ ] #18　予定作成を基本項目から始め、対象未選択・複製・下書き・公開確認を揃える（P1）
- [ ] #19　繰り返し練習の日程調整・家庭ごとの初回通知・年度境界での下書き分割を実装する（P1）
- [ ] #20　公開済み予定の変更・再回答・中止で過去の回答を保全し、影響する回だけ通知する（P0）
- [ ] #21　お知らせ作成と予定からの連絡で、実際に届く選手・家庭を確認できるようにする（P1）
- [ ] #22　未回答への連絡を手動確認制にし、宛先の解決と回答リンク登録を一括化する（P1）
- [ ] #23　配信管理を「要確認・予約・履歴」で整理し、失敗した宛先だけを再送する（P1）
- [ ] #24　予定・お知らせの添付を個別に再試行できるようにし、容量上限とメモリ使用量を見直す（P2）

### 運営・名簿と年度更新（6件）

- [ ] #25　運営の入口を選手検索と要対応に絞り、名簿は氏名・学年・家族連携だけを先に表示する（P1）
- [ ] #26　選手登録を氏名と生年月日の2項目にし、4月1日生まれを含め学年を正しく計算する（P0）
- [ ] #27　選手の招待リンクを発行し、保護者がログイン中の家族への追加を確定できるようにする（P0）
- [ ] #28　名簿CSV取込で反映前に行別差分を確認し、未保存の成功表示をなくす（P1）
- [ ] #29　班の一括同期を差分更新に変え、変更のない所属と手動班を保つ（P0）
- [ ] #30　年度更新で進級・卒業・配信担当の差分を確認し、適用日から切り替える（P1）

### 設定・集計（3件）

- [ ] #31　チーム設定と定型の管理を必要時に開き、引き継ぎ・削除を日常操作から分ける（P2）
- [ ] #32　組織横断のシステム管理をチーム運営から分離し、組織・履歴を検索できるようにする（P2）
- [ ] #33　統計をDBで集計し、回答率・参加予定・未回答の分母をWebとiOSで揃える（P1）

### iOS・横断検証（4件）

- [ ] #34　iOSの家族ホーム・予定・回答を共通仕様へ移し、保存後の全件読込をなくす（P1）
- [ ] #35　iOSのコーチ・管理画面を共通の配信権限、名簿、年度処理に合わせる（P1）
- [ ] #36　主要クエリの実行計画を比較し、取得範囲・インデックス・キャッシュを見直す（P2）
- [ ] #37　3つの立場をまたぐ受入テストと、既存データを保つ段階移行を検証する（P1）

## 合意済みの運用と分けて扱う点

- 回答締切の「前日18時」、選手招待リンクの「7日間」は試作例。変更できるようにし、既存の設定を一律に上書きしない。
- 新年度の担当と対象の再確認は必須。年度が始まる前に翌年度分を先行公開するかは未確定。3月分から4月分へ自動で公開を広げない。
- 既存の自由記入を新しい共有備考として一括公開しない。旧データから過去の参加対象を確定できない場合も推測で補わない。

## 完了の判断

- 同じ架空のチームで、公開から保護者の回答、コーチの手動連絡、管理者の対応、年度切替までを通して検証する。WebとiOSで同じ対象・件数・状態になることを確認する。
- 各実装のPRには対象Issue、変更箇所、再現手順、受入結果、該当する前後の計測値を残す。UI変更にはスマホまたはPCの該当状態、データ移行には既存記録の保全、再実行と復旧方法を含める。
- 測定には合成データとテスト用の配信先を使う。初期JS、PWA事前取得、DB応答量、リクエスト回数、端末上の体感を別々に比較する。試作・模擬通信の値は本番実績に数えない。
- このIssueは進捗管理用。各作業の完了と横断テストの結果を照合してから閉じる。

---

## [#3 性能計測を自動化し、初期表示・回答保存・一括処理の退行を検出する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/3)

全体計画 #2　／　優先度 P0　／　単独で着手可

表示速度と通信量を同じ条件で比較できるようにする。これまでの比較はローカルの本番用ビルドと合成データ。外部フォント取得とSentryのビルド処理を省略し、実際の端末・本番DBの遅延は含めていない。

## 実装範囲

- 20・80・300人、通常24予定と負荷用120予定、回答率75%、兄弟2人、保護者／スタッフ兼保護者／管理者を再現する。外部配送は模擬する。
- ルート別の初期JS（gzip）、PWA事前取得（非圧縮）、サーバーから認証・DBへの要求回数、DB応答JSON、ブラウザへの応答、保存後の再取得を別集計する。初回・再訪、直列と並列を分ける。
- 通信遅延30ms／要求の比較では予熱後に各9回以上を交互に測り、中央値とばらつきを残す。実機は回線、端末、キャッシュ条件を明記しモバイルとPCを分ける。
- 既存のVitestと本番用ビルドに再現手順を加える。安定した件数・容量からCIに取り入れ、環境依存の時刻は別途記録する。

## 受入条件

- [ ] 同じデータで変更前後を再測定でき、失敗、429、空の応答や権限不足を高速化に数えない。
- [ ] ホーム・予定詳細の初期JS目標は350／400 KiB以下、次段階は250／300 KiB。PWAは3 MiB以下から1 MiB以下を目指す。
- [ ] 実機の目標はp75でLCP 2.5秒、INP 200ms、CLS 0.1以内。回答の押下反応100ms・保存800ms、次段階50ms・500msを別指標にする。模擬値や未計測を合格扱いしない。

## 現行コード（efdeff88）

[`package.json`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/package.json) ・ [`vitest.config.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/vitest.config.ts) ・ [`next.config.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/next.config.ts) ・ [`lib/fetchers.test.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.test.ts)

---

## [#4 共通UIを整理し、家族・コーチ・運営の入口と戻り先を分ける](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/4)

全体計画 #2　／　優先度 P0　／　単独で着手可

保護者は未回答、コーチは日付、運営は選手名から作業を始められるようにする。兼任者が意図せず別の立場やチームで操作しないことを優先する。

## 実装範囲

- 家族側の主導線は「ホーム・予定・お知らせ・家族」。スタッフ側は「予定・配信」を軸に権限に応じて管理や下書き・要確認へ進める。PCのサイドバーとスマホのナビを同じ権限表から作る。
- 共通ヘッダーには現在のチームと立場、必要な切替だけを置く。権限のない作成・配信・管理機能を初期化しない。未保存の切替は入力を保護する。
- 日時・対象・状態と主操作を優先。見出しを繰り返す説明、通常時の警告、飾りの集計パネルを除く。ボタンは「3回を公開する」「変更を保存」など結果が分かる短い日本語。
- 一覧、詳細、確認、空状態、読み込み、失敗・再試行の共通部品を揃える。確認が必要なときだけ影響範囲を示す。

## 受入条件

- [ ] 保護者だけ、コーチのみ、兼任、管理者、複数チームで入口と権限が一致し、別チームの候補や下書きが混ざらない。
- [ ] 詳細から戻ると検索語・フィルター・選択日・スクロール位置が戻る。表示対象外になった場合は理由を示す。
- [ ] 本文の強調操作は原則1つ。出欠の対等な選択肢に優劣を付けない。スマホ、200%拡大、キーボードで氏名・状態・操作が欠けず、色だけに依存しない。

## 現行コード（efdeff88）

[`components/app-layout.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/app-layout.tsx) ・ [`components/app-shell.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/app-shell.tsx) ・ [`components/mobile-nav.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/mobile-nav.tsx) ・ [`components/sidebar-content.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/sidebar-content.tsx) ・ [`components/team-nav.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/team-nav.tsx)

---

## [#5 初期JavaScriptから作成フォーム・地図・出欠グラフを切り離す](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/5)

全体計画 #2　／　優先度 P0　／　前提 #3

調査時の初期JSはログイン604.8、ホーム594.8、一覧615.9、予定詳細744.3 KiB。必要時に読み込む比較試作では順に312.4、299.0、328.3、352.0 KiBになった。いずれもgzip、詳細は座標なし。実際の表示時間は別に測る。

## 実装範囲

- 共通レイアウト、PC・モバイル両方の作成入口から予定・お知らせ作成フォームの静的依存を外す。開いたときに該当機能だけを読み込む。
- 会場名と外部地図リンクを先に表示する。MapLibreは地図表示・場所選択を要求されたときだけ読み込む。出欠グラフは集計を開いたときに限定する。
- 既に遅延しているQR、PDF、CSV、統計グラフを共通の依存に戻さない。読み込み時・失敗時にも入力中の値とフォーカスを保つ。

## 受入条件

- [ ] ログイン・保護者ホーム・お知らせ・設定で、初期スクリプトにも操作前の追加要求にも地図・グラフ・作成専用コードが含まれない。PWAの事前取得は別計測。
- [ ] 同条件でホーム350 KiB、予定詳細400 KiB以下を目安にルート別の差を記録する。
- [ ] 初回の作成、地図で選択、座標あり・なし、ダイアログ再表示、読込失敗からの再試行が成立する。

## 現行コード（efdeff88）

[`components/app-shell.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/app-shell.tsx) ・ [`components/global-create-event-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/global-create-event-dialog.tsx) ・ [`components/global-create-info-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/global-create-info-dialog.tsx) ・ [`components/mobile-create-fab.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/mobile-create-fab.tsx) ・ [`components/location-picker.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/location-picker.tsx) ・ [`[id]/attendance-list.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/attendance-list.tsx)

---

## [#6 PWAの事前取得を絞り、ログアウト時・オフライン復帰時の動作を直す](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/6)

全体計画 #2　／　優先度 P0　／　前提 #3

比較ビルドの事前取得は140件・10.13 MiB。JS分割だけでは148件・10.17 MiBで、招待PDF用の日本語フォントを除くと4.97 MiB。これらは非圧縮の対象ファイル総量で、毎回の通信量や初期JSと合算しない。

## 実装範囲

- オフライン案内、最低限の画面資産とアイコンを選んで事前取得する。約5.19 MiBのPDF用フォント、地図、管理・集計専用チャンクは利用時に読み込む。生成物の手編集を避け、設定と生成結果を照合する。
- 実際のmanifest、Service Workerの依存スクリプト、オフライン画面に対する未ログイン時のリダイレクトを解消する。公開する静的資産だけを明示し、オフラインの再読み込み操作を動作させる。
- 接続復帰時の一律再読込と先読みを見直す。入力中の備考・下書きを消さず、保存待ちを確定済みと表示しない。個人別応答、招待・回答リンク、権限を共有キャッシュに残さない。

## 受入条件

- [ ] 新規導入・更新・ログアウト・別家庭でのログイン・機内モードと復帰を確認。必要なスクリプトがログイン画面に転送されず、オフライン案内を表示できる。
- [ ] 事前取得総量はまず3 MiB以下、次に1 MiB以下を目標にする。チャンク一律除外で約0.41 MiBにした試作値だけで合格にしない。
- [ ] 初回の地図・招待PDF出力も動作し、古いキャッシュが残った端末から新バージョンへ移行できる。

## 現行コード（efdeff88）

[`next.config.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/next.config.ts) ・ [`src/middleware.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/middleware.ts) ・ [`supabase/middleware.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/utils/supabase/middleware.ts) ・ [`app/manifest.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/manifest.ts) ・ [`offline/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/offline/page.tsx) ・ [`lib/pdf-generator.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/pdf-generator.ts)

---

## [#7 開催回ごとの参加対象者を共通化し、回答・名簿・配信・統計の分母を揃える](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/7)

全体計画 #2　／　優先度 P0　／　単独で着手可

予定詳細の名簿、回答対象判定、Web統計、集計SQLで条件が異なる。学年と班を併用すると、同じ回の対象者が一致しない。WebとiOSの各経路から同じ判定を利用する。

## 実装範囲

- 対象に指定した学年または班の在籍選手を選手IDで重複排除する。チーム全体の明示指定と未選択を区別し、既存の条件なし予定は旧仕様を判別して移行する。スタッフの業務上の閲覧と選手としての参加を区別する。
- 組織・年度・公開時点・対象・受付状態の判定を共通化する。個々の回答、閲覧、連絡、統計には用途別の条件を重ねる。判定後に件数とページ範囲を決める。
- 公開時の回別対象と変更履歴を記録する。過去の対象を現在の所属だけで再解釈しない。復元できない既存データは不明点を示し、一律に対象を広げない。
- 回答済みは出席・遅刻・早退・欠席、参加予定は前3つ。未回答と再回答待ちは分け、再回答待ちを参加確定に含めない。実参加は推定しない。

## 受入条件

- [ ] 合成8人で学年4人、班4人、重複2人なら対象は6人。出席4人・残り未回答なら4/6で、全8人や積集合2人が分母にならない。
- [ ] 年度替わり、移籍、退会、手動班変更後も過去の対象と保存回答を再現できる。対象ゼロ、非公開、中止、期限後受付の境界も試験する。
- [ ] Web・iOS・SQLで同じケースを実行し、名簿の対象ID、回答可否、集計、通知候補の違いを用途ごとに説明できる。

## 現行コード（efdeff88）

[`lib/attendance-policy.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-policy.ts) ・ [`lib/attendance-policy.test.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-policy.test.ts) ・ [`[id]/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/page.tsx) ・ [`server/attendance-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/attendance-service.ts) ・ [`migrations/20260617000000_add_attendance_summary_rpc.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/migrations/20260617000000_add_attendance_summary_rpc.sql) ・ [`migrations/20260618040000_add_team_stats_rpc.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/migrations/20260618040000_add_team_stats_rpc.sql)

---

## [#8 運営がスタッフごとに全体一斉・学年別・班別の配信権限を独立設定できるようにする](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/8)

全体計画 #2　／　優先度 P0　／　前提 #7

マネージャー以上かどうかだけでは運用に合わない。配信を任されたコーチが、許可された宛先から選んで連絡できるようにする。

## 実装範囲

- 管理画面でチーム・年度・担当者を選び、全体一斉、各学年、各班を個別に付与・解除する。変更前後の追加・解除と影響する予約だけを確認し、役割、名簿編集、時刻閲覧は連動させない。
- 宛先選択は未選択から開始。全体一斉だけの許可では各学年・各班を単独選択できない。許可済みの複数範囲で全選手になる場合は「チーム全員が対象です」と選択時・確認時に明示して許可する。
- 通常は在籍者、予定からの一部連絡はその回と選択範囲の共通部分に限る。変更・中止は作成者を問わず、通知先のない家庭も含む各回の全対象をカバーできるスタッフに限る。
- サーバーで選択範囲と実際の宛先を照合する。公開、予約実行、変更、中止、催促、再送を共通化。確認後に対象・権限が変われば処理を止め、本文を保ったまま再確認を促す。既存ロールからの移行差分を事前に検証する。

## 受入条件

- [ ] 全体のみ、学年のみ、班のみ、全選手を含む許可範囲の和集合、対象0人、未選択、別チームを検証。権限外を黙って除外して送らない。
- [ ] 通常の小4は3人、合同練習内の小4は2人のケースで送り分ける。小4担当だけでは小4・小5の合同練習を変更・中止できない。全対象への配信許可があれば、作成者以外のスタッフも操作できる。
- [ ] 同人数の入れ替わり、確認後の解除、旧クライアントからの操作も再判定する。追加・解除の操作者と適用時点を追跡できる。

## 現行コード（efdeff88）

[`lib/permissions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/permissions.ts) ・ [`server/permissions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/permissions.ts) ・ [`server/event-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts) ・ [`server/announcement-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/announcement-service.ts) ・ [`members/role-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/role-dialog.tsx) ・ [`lib/push-notification.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/push-notification.ts)

---

## [#9 回答リンクは本人分に限定し、「みんなの出欠」は対象家庭に3項目だけ返す](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/9)

全体計画 #2　／　優先度 P0　／　前提 #7

リンクを開いた人、対象選手と連携済みの家族、担当スタッフで返すデータを分ける。予定詳細を開いただけで他の家庭の名簿を取得しない。

## 実装範囲

- メールのリンクでは対象の回・本人1人の回答と変更手段を表示する。アカウント登録を回答の前提にしない。兄弟、他の選手、全体人数、既読、CSVを返さない。リンク失効と回答締切を区別する。
- ログイン後に家族連携と参加対象を再照合する。自分の子が対象なら、欠席・未回答でも「みんなの出欠」を開ける。学年・班をまたいだ対象全員の氏名、出欠、共有備考だけを専用の取得処理で返す。対象外の家庭には人数も返さない。
- 到着・退出予定時刻は共有備考と分離。本人家族と担当選手の時刻を閲覧できるスタッフに限定し、配信許可や管理者ロールだけでは広げない。リンクでは本人の時刻入力を可能にし、保存済み時刻の参照は家族ログイン後に限定する案で検証する。
- 自由記入は共有備考のみ。「コーチへの連絡」欄は作らない。旧備考の一括公開を避け、従来の公開範囲を保った上で、家族が共有用に確認し直せるようにする。

## 受入条件

- [ ] 本人リンク、家族、同じ回の他家庭、対象外家庭、担当スタッフ、配信権限のみのスタッフでUIと返却データの両方を確認する。
- [ ] 時刻欄に10:15、共有備考に「先に始めてください」と入力したとき、他家庭には時刻欄を返さない。共有備考に自分で書いた内容はそのまま共有される。
- [ ] 未展開時の共有名簿取得0回。既読・連絡先・更新時刻・非共有時刻を他家庭の初期データ、通知、標準CSV、キャッシュに含めない。

## 現行コード（efdeff88）

[`actions/public-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/public-actions.ts) ・ [`view/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/public/events/view/page.tsx) ・ [`components/public-attendance-list.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/public-attendance-list.tsx) ・ [`[id]/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/page.tsx) ・ [`lib/attendance-utils.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-utils.ts) ・ [`server/attendance-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/attendance-service.ts)

---

## [#10 初回の出席・欠席を1タップで保存し、変更と備考は選手ごとに編集する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/10)

全体計画 #2　／　優先度 P0　／　前提 #7、#9

回答対象は開催回×選手。現行の保存サービスが返す確定レコードを利用し、1人の回答後にページ全体を読み直さない。比較用REST保存は認証込み7要求・4段階、30ms遅延で中央値139ms。Web画面再取得は別。

## 実装範囲

- 未回答の出席・欠席は押した時点で保存する。選択中の行だけ即応・処理中にし、確定後は氏名・回答と「変更」「備考を追加」を表示する。同じボタンで未回答へ戻さない。
- 遅刻・早退は任意の到着／退出予定と共有備考を入力して保存。時刻の閲覧者と備考の共有先を入力箇所で示す。集合後かつ開始前の到着を扱えるようにする。回答済みの変更と備考は明示保存し、フォーカス離脱で送信しない。
- 遅刻と早退を切り替えたら旧時刻を引き継がず、出席・欠席への確定時には不要な時刻を消す。備考の未指定と明示的な削除を区別する。
- 権限・対象・中止・期限と回答の版を保存時に検証。サーバーで確定した行と必要な集計差分を返す。結果不明時は該当行を照合し、競合は最新値と入力を並べて再確認する。

## 受入条件

- [ ] 兄弟の片方だけを保存してももう一方の操作を妨げず、連打・順序逆転でも二重反映や古い回答の上書きが起きない。
- [ ] 通信断・同時編集・締切到達・中止時も入力が失われず、未確定分を人数へ加えない。閉じるだけで確定しない。
- [ ] 通常成功1回につきページ全体の再取得0回。押下反応100ms・保存800ms以内を初期目標に、リアルタイム通知を含め実測する。

## 現行コード（efdeff88）

[`components/attendance-toggle.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/attendance-toggle.tsx) ・ [`components/public-attendance-toggle.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/public-attendance-toggle.tsx) ・ [`actions/family-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/family-actions.ts) ・ [`server/attendance-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/attendance-service.ts) ・ [`attendance/route.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/api/events/%5Bid%5D/attendance/route.ts)

---

## [#11 保護者ホームは未回答を先頭にし、回答後は次の集合時刻・場所に切り替える](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/11)

全体計画 #2　／　優先度 P0　／　前提 #3、#4、#10

ホームの既存取得は20件を取ってから対象を判定し、最大5件を表示する。80人の比較では取得項目だけを削っても175→173ms。認証2回と集約応答1回の模擬構成で107ms。実DBでの効果は別途計測する。

## 実装範囲

- 子ども×予定ごとに回答可能な未回答と再回答待ちを判定してから件数・表示順・表示上限を決める。1予定に兄弟をまとめ、対象の子だけを表示する。再回答には前回値を添える。
- 未回答がゼロなら次に参加する子の集合時刻・会場を最優先にし、開始時刻と混同させない。全員欠席なら次の予定と確定した回答を表示する。中止や重要な訂正が埋もれないようにする。
- 家族の対象予定・自分の子の回答・集合情報・重要変更・未読数を少ない往復で取得する。家族モードではスタッフ兼任でも他選手の回答、編集用テンプレート、添付本文を取得しない。共通情報とホーム固有の取得を他ページに波及させない。
- 連携前は子どもの追加、予定なしは空状態、読込失敗は再試行を示す。受付終了の予定を未回答の主操作に出さない。

## 受入条件

- [ ] 直近20件が対象外／回答済みでも、その後の回答対象が見つかる。最後の1人の保存が確定すると同じ画面で次の集合に切り替わる。
- [ ] 80人・300人の一般保護者とスタッフ兼保護者で、自分の子が同じ場合に出欠明細量がチーム人数に比例しない。
- [ ] 認証込みのサーバー側要求は予熱後10回からまず5回以下、最終目標3回。対象外・失敗・空の応答を成功に数えず、初回と再訪の応答時間を記録する。

## 現行コード（efdeff88）

[`app/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/page.tsx) ・ [`_components/dashboard-events.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/dashboard-events.tsx) ・ [`_components/dashboard-events-client.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/dashboard-events-client.tsx) ・ [`_components/dashboard-announcements.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/dashboard-announcements.tsx) ・ [`lib/fetchers.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.ts)

---

## [#12 予定一覧・カレンダー・詳細をつなぎ、表示中の期間だけ取得する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/12)

全体計画 #2　／　優先度 P1　／　前提 #4、#7、#9

一覧は初期表示でも前後1年のカレンダー用データを取得し、日別表示が現在の一覧ページに依存する。チーム別カレンダーには過去側の範囲指定もない。印の付く日とその日の内容を一致させる。

## 実装範囲

- 初期は直近10〜20件の概要を日付順に表示。兄弟をまとめ、複数チームでは所属名と絞り込みを付ける。対象・公開判定の後にページを分け、本文・添付・全員分の回答は持たせない。
- カレンダーを開いたら表示月の件数だけを取得し、日付選択時にその日の予定を取得する。JSTの日付で区切り、進行中は終了まで今日に残す。履歴から過去の詳細も開ける。
- 詳細は集合・開始終了・場所・自分の子の回答・締切を先に表示。中止、対象外、受付終了、期限後受付を区別する。締切後の案内と設定済みの連絡方法を示す。編集用テンプレート、共有名簿、地図は各操作時に取得する。
- 端末カレンダー連携は対象・公開条件と変更・中止を照合する。詳細から戻って日付・位置・フィルターを復元する。

## 受入条件

- [ ] 一覧の11件目以降、過去、月境界、複数チーム、予約公開前で印と選択日の全件が一致する。
- [ ] リスト表示中のカレンダー専用要求は0回。詳細の未展開名簿・編集用テンプレートも0回。
- [ ] 80人の比較試作は一覧12→10要求・12.3→4.9 KiB、詳細16→10要求・2.7→1.5 KiB。必要機能を含めた実装で差を再測定する。

## 現行コード（efdeff88）

[`events/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/page.tsx) ・ [`events/events-client.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/events-client.tsx) ・ [`[id]/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/page.tsx) ・ [`schedule/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/schedule/page.tsx) ・ [`[token]/route.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/api/calendar/%5Btoken%5D/route.ts)

---

## [#13 お知らせは重要・未読・すべてで探せるようにし、変更と中止を予定へつなぐ](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/13)

全体計画 #2　／　優先度 P1　／　前提 #4、#7

受信箱で変更内容と判断に必要な差分が分かるようにする。ホームの未読数、一覧、詳細の対象判定と既読の意味を揃える。

## 実装範囲

- 「重要・未読・すべて」から選ぶ。通常連絡、訂正、中止を文字で区別し、変更前後と関連する予定への入口を詳細に置く。繰り返し通知は対象日を一覧にし、回答後に元の一覧から次の回へ進める。
- 概要・日時・重要度・本人の既読状態をページ単位で取得。本文・添付・管理用の既読内訳を必要時に取得する。ホームの未読数は公開・対象・期間を揃え、全IDの持ち回りを減らす。
- 既読は詳細を表示したアカウントにだけ記録する。先読みや一覧表示で既読にしない。通知受付、既読、回答は別の状態。バッジは成功分だけ差分更新する。

## 受入条件

- [ ] 同じ家庭の別の保護者、他学年、予約投稿、訂正、中止、未読0件で未読数と表示条件が一致する。
- [ ] 1通に含まれる複数日程のうち1日・1人を回答しても、他の日の回答や他アカウントの既読は変わらない。
- [ ] 一覧の初回応答に全員の既読明細や本文・添付本体がなく、取得失敗時は未読ゼロと誤表示しない。

## 現行コード（efdeff88）

[`_components/announcements-list-container.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/announcements-list-container.tsx) ・ [`_components/dashboard-announcements.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/dashboard-announcements.tsx) ・ [`[id]/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/information/%5Bid%5D/page.tsx) ・ [`server/read-status-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/read-status-service.ts) ・ [`lib/fetchers.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.ts)

---

## [#14 家族画面で子どもの追加、保護者の招待、通知先の登録を分ける](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/14)

全体計画 #2　／　優先度 P1　／　前提 #4、#9

家族で共有できる範囲を、登録する人が操作前に把握できるようにする。選手を連携する招待自体の発行と確定は運営・家族連携の項目で扱う。

## 実装範囲

- 家族画面の先頭に連携した子の氏名・学年・所属を置く。「子どもを追加」「保護者を招待」「メールを追加」を分け、共有できる情報と操作を確認箇所で短く伝える。
- 連携前は受け取ったリンクを主な入口とし、既存のQR・コードとPINを使う人も迷わず進める。連携後に追加した子を明示し、未回答があればホームに戻れるようにする。
- この端末の通知、メール、カレンダー連携、アカウントを必要時に開く。通知先未登録と家族未連携を区別する。解除前に今後の閲覧・回答・通知への影響を示す。

## 受入条件

- [ ] 保護者を追加する場合とメールリンクで本人分だけ回答する場合のアクセス範囲が違い、後者に家族全体の閲覧権が付かない。
- [ ] 新規家族、既存家族に下の子を追加、別家族でログイン、通知拒否、解除、端末切替を確認。連携だけで回答や既読を作らない。
- [ ] 家族画面の初期取得から管理用名簿、未使用の招待一覧、QRスキャナーの初期化を外す。

## 現行コード（efdeff88）

[`settings/family-tab.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/settings/family-tab.tsx) ・ [`settings/settings-client.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/settings/settings-client.tsx) ・ [`[token]/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/invite/family/%5Btoken%5D/page.tsx) ・ [`components/connect-action-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/connect-action-dialog.tsx) ・ [`server/family-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/family-service.ts)

---

## [#15 WebとiOSのリアルタイム更新を、表示中の予定・選手・配信に絞る](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/15)

全体計画 #2　／　優先度 P1　／　前提 #10、#7

現在はテーブル単位の通知を受けてWebは2秒後にルートを再取得し、iOSは画面へ再読込を通知する。自分の保存結果に追随する再取得と、他の家庭から届く変更を区別する。

## 実装範囲

- 家族ホームは自分の子と重要変更、出欠表は開いた回、コーチ一覧は該当行と人数、管理は該当する連携状態、配信は実行中の結果だけ更新する。表示していない画面の購読を整理する。
- 更新IDと版を使って、自分の保存応答と同じ変更、古いイベント、重複を除く。連続更新はまとめ、個人情報を含む生の変更データを他家庭に配らない。必要なら変更通知後に許可された差分だけ取得する。
- 切断・復帰、バックグラウンド、チームや権限切替で購読を破棄・再作成し、取り逃しと削除を再照合する。編集中の値は勝手に上書きしない。

## 受入条件

- [ ] 2端末で同じ回を開き、回答・再回答・中止が反映される。別の予定や別チームの更新で画面全体の再取得が起きない。
- [ ] 複数家庭が連続回答しても人数は重複せず、保存成功後の自身の通知で全画面更新を行わない。切断中の変更も復帰後に一致する。
- [ ] 連携解除・権限失効・ログアウト後に前の選手の表示や購読が残らない。画面往復前後の購読数と要求回数を比較する。

## 現行コード（efdeff88）

[`components/realtime-tracker.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/realtime-tracker.tsx) ・ [`components/app-shell.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/app-shell.tsx) ・ [`Core/RealtimeCoordinator.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Core/RealtimeCoordinator.swift) ・ [`Events/EventDetailView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Events/EventDetailView.swift)

---

## [#16 コーチは日付から予定を開き、回答数・未回答・遅刻早退を確認できるようにする](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/16)

全体計画 #2　／　優先度 P1　／　前提 #4、#7、#9

チームダッシュボードと予定一覧で、一覧には使わない各選手の回答を先に取得している。300人・回答率75%の模擬ケースで、ダッシュボードに4,500件、チーム予定一覧に2,250件の出欠が含まれた。

## 実装範囲

- 予定一覧は日付・名前・開始・会場・回答済み/対象人数に絞る。行全体から詳細へ進み、変更・中止・複製・連絡・履歴は詳細から開く。初期画面の集計カードや点呼は外す。
- 一覧の各回はまとめて集計する。表示件数分の個別RPCや全員の出欠取得を避ける。詳細で名簿を開いたら必要な範囲だけ取得し、選手IDで照合する。
- 出欠表は氏名・学年・状態・共有備考を基本に、未回答、再回答待ち、遅刻、早退を絞り込む。担当者だけが担当選手の到着／退出予定を確認できる。
- 参加予定・回答済み・未回答を明確にし、未回答から手動連絡へ進める。通常の名簿からチェック操作を外し、旧確認履歴の意味は変えない。

## 受入条件

- [ ] 対象6人、回答4人、参加予定4人から、未回答1人が遅刻を保存すると回答5人・参加予定5人・未回答1人。確認フラグを変えても結果は同じ。
- [ ] 初期一覧に回答明細・備考・既読一覧がない。10回表示しても集計リクエスト数が10倍にならない。
- [ ] 当日・過去・中止の各回で絞り込み、名簿から戻ると元の位置に戻り、担当外の時刻は届かない。

## 現行コード（efdeff88）

[`_components/team-event-list.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/team-event-list.tsx) ・ [`dashboard/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/dashboard/page.tsx) ・ [`schedule/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/schedule/page.tsx) ・ [`[id]/attendance-list.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/attendance-list.tsx) ・ [`[id]/coach-check-button.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/coach-check-button.tsx)

---

## [#17 公開と通知配送を分離し、家庭別の一括処理・重複防止・再試行を共通化する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/17)

全体計画 #2　／　優先度 P0　／　前提 #3、#8

単発予定作成が通知完了を待ち、回答用トークンは対象者ごとに登録している。メール、Web Push、iOS Pushで宛先解決と結果の記録を統一する。配信画面や予定の作成フォームは各画面のIssueで扱う。

## 実装範囲

- 公開内容と配信待ちの記録を一貫して保存し、受付後は非同期で配送する。予約は実行時に対象・権限・重複を再検査し、差があれば公開と通知を保留する。既存の予約処理と二重起動しないようにする。
- 対象選手→家庭→利用可能な通知先を一括解決する。通知先なしの家庭は対象に残す。管理者や別チャネルの宛先が自動追加されないよう、全経路で実際の受信者を照合する。
- 繰り返しの初回通知は複数日・兄弟を家庭単位の1件にまとめる。回答リンクは各回・本人の範囲を守る。家庭単位の配信とチャネル・端末ごとの配送結果を区別する。
- トークンを一括登録し、既存のメール一括送信を活かす。APNs接続再利用と同時実行数の制限を検証する。公開の版、家庭、配信経路・宛先などで重複を防ぎ、結果不明時は先に照合する。

## 受入条件

- [ ] 7人・6家庭・通知可能5家庭の3回分で、初回通知は各家庭に1件ずつ計5件。各家庭には対象日のみを含め、通知先のない1家庭も参加対象に残る。
- [ ] 二重タップ、再実行、途中終了、部分失敗、権限失効を模擬。予定の重複なし、成功先の再送なし。再送時も現在の許可と当初の対象を照合する。
- [ ] 配送先を意図的に遅らせても受付は完了する。目標は2秒以内、次に1秒以内。要求回数と配送完了時間を別計測し、実際の家庭には通知しない。

## 現行コード（efdeff88）

[`server/event-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts) ・ [`server/announcement-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/announcement-service.ts) ・ [`lib/push-notification.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/push-notification.ts) ・ [`lib/apns.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/apns.ts) ・ [`lib/mail-utils.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/mail-utils.ts) ・ [`actions/gas-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/gas-actions.ts)

---

## [#18 予定作成を基本項目から始め、対象未選択・複製・下書き・公開確認を揃える](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/18)

全体計画 #2　／　優先度 P1　／　前提 #4、#8、#17

コーチが日付から単発の練習を作り、配信対象を確認して公開できるようにする。作成時の全員初期選択と、管理できる全チームのテンプレート待ちを解消する。

## 実装範囲

- 最初に予定名、開催日、集合・開始・終了、会場、対象の要約を示す。回答締切、期限後の受付、繰り返し、種別・持ち物、公開予約は必要に応じて展開する。集合を開始と別に保持し、未設定なら架空の時刻を補わない。
- 対象は必ず未選択から始める。単発・複製・定型・下書き再開とも配信可能な選択肢を照合する。複製では出欠、宛先、既読、通知履歴、個別リンクを引き継がない。
- 選択中のチーム・用途に必要な候補だけを取得する。定型の読み込みを待たず入力でき、入力済み項目と競合したら反映項目を選べる。
- 「公開前に確認」で開催日・集合・会場・締切・公開時点、選手数・家庭数・通知可能数・通知先なしと対象者の内訳を確認できる。修正しても入力を保持する。

## 受入条件

- [ ] 未選択、対象0人、権限変更時に公開されない。複製元の対象やチーム切替前の班が残らない。
- [ ] 集合7:45、開始8:00、終了10:00を別々に保存し、公開後の保護者画面にも正しく反映する。締切「前日18時」は試作例として設定可能にし、固定しない。
- [ ] 公開ボタンの連打や応答途絶でも予定は1件。作成開始時に別チームのお知らせ雛形・全名簿・地図の初期取得がない。

## 現行コード（efdeff88）

[`components/create-event-form.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/create-event-form.tsx) ・ [`components/global-create-event-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/global-create-event-dialog.tsx) ・ [`actions/common-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/common-actions.ts) ・ [`actions/event-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/event-actions.ts) ・ [`server/event-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts)

---

## [#19 繰り返し練習の日程調整・家庭ごとの初回通知・年度境界での下書き分割を実装する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/19)

全体計画 #2　／　優先度 P1　／　前提 #18

単発と同じ入口から、毎週の練習を除外日や会場変更込みで公開する。既存の一括登録を活かし、曜日・時刻のずれと上限での無言の打ち切りを防ぐ。

## 実装範囲

- 開始日・曜日・終了日からJSTの開催候補を生成し、日付ごとの開催有無、会場の上書き、集合・開始・終了・回答締切を一覧で確認する。上限超過、開催0件、重複候補は反映前に示す。
- シリーズと開催回を識別し、確定した回だけを一括登録する。未回答の全組み合わせを先に書き込まず、回答は開催回×選手で独立させる。
- 初回は各家庭に該当する日程を1件にまとめる。保護者は各日を開いて子ごとに回答し、一覧へ戻って次の回へ進める。
- 年度をまたぐ場合は当年度の公開可能分と新年度の下書きを分ける。新年度の担当・参加対象の確認が済むまで未公開。旧担当には許可外の新名簿を見せない。年度内の先行公開可否は未確定として扱う。

## 受入条件

- [ ] 2027年2月の毎週日曜で14日を外し、21日だけ会場変更。7・21・28日の3回だけが同じJST時刻で生成され、各締切はそれぞれの日付から計算される。
- [ ] 3/21・3/28だけを公開し、4/4・4/11はまとめて下書き。年度設定確定だけでは通知されず、新担当が確認して4月分だけを公開できる。
- [ ] 回数・日数上限超過では途中まで登録しない。同一操作の再試行で重複する回・初回通知がない。

## 現行コード（efdeff88）

[`actions/event-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/event-actions.ts) ・ [`components/create-event-form.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/create-event-form.tsx) ・ [`server/event-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts) ・ [`lib/date-utils.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/date-utils.ts) ・ [`Events/EventFormView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Events/EventFormView.swift)

---

## [#20 公開済み予定の変更・再回答・中止で過去の回答を保全し、影響する回だけ通知する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/20)

全体計画 #2　／　優先度 P0　／　前提 #19、#8、#10

公開後の中止に現在の削除処理を流用すると回答や履歴が失われる。中止状態を保存し、変更前後と影響する家庭をコーチが確認できるようにする。

## 実装範囲

- 「この回だけ」を初期値にし、「この回以降」は実際に変更する日付を列挙する。終了済み・中止済みの回を除外。対象変更を伴う場合は影響する変更前後の範囲も確認する。
- 全対象をカバーするスタッフなら作成者以外も操作可能。各回の対象には通知手段のない家庭も含む。部分権限では操作を提示せず、サーバーも拒否する。
- 変更した項目、回答済み件数、通知対象の差分を提示する。日時・集合場所の変更で「回答を維持する」「前の回答を残して再回答を求める」を選ぶ。元の未回答は維持し、再回答待ちは前回値を見せて参加確定から除く。
- 中止理由は任意。受付と以降の催促・不要な予約を停止し、欠席・未回答も含む該当回の全対象家庭へ中止を通知する。変更・中止前の回答、対象、通知履歴は保持する。

## 受入条件

- [ ] 小4・小5合同で小4だけの担当者は不可。全範囲の別担当者で1回のみ、以降の複数回、途中の権限変更を試し、一部だけ確定しない。
- [ ] 4件回答済みの変更で維持／再回答をそれぞれ検証。中止後は既存リンクや入力中の端末からも新たに回答できず、以前の4件は残る。
- [ ] 通知失敗後も中止は保持され、成功した家庭・別の回への重複通知や予定の再作成が起きない。

## 現行コード（efdeff88）

[`[id]/edit-event-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/edit-event-dialog.tsx) ・ [`actions/event-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/event-actions.ts) ・ [`server/event-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts) ・ [`server/attendance-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/attendance-service.ts) ・ [`[id]/route.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/api/events/%5Bid%5D/route.ts)

---

## [#21 お知らせ作成と予定からの連絡で、実際に届く選手・家庭を確認できるようにする](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/21)

全体計画 #2　／　優先度 P1　／　前提 #4、#8、#17

通常のお知らせと予定に紐づく連絡で、同じ学年を選んでも宛先が変わる。送る人が、どのチームのどの範囲へ何が届くかを最終確認できるようにする。

## 実装範囲

- 通常のお知らせは件名・本文・対象から開始。重要度・添付・予約・雛形は必要時に開く。予定から始めた場合は対象の開催回を固定表示し、通常のお知らせと下書きを分ける。
- 許可された宛先だけを未選択で提示。選択済み学年と班を合わせた後、予定起点ならその回の参加対象と重ねる。チーム全員と「この予定の対象全員」を明確に書き分ける。
- 確認画面に件名・本文・公開日時・対象の要約と選手数、家庭数、通知可能数、通知先なしを表示。名前の内訳は開いた時に取得する。修正・戻る・保留で本文を失わない。
- 公開後の訂正は元のお知らせから変更点と再通知の要否を確認する。予約や下書きでアカウント・チーム・権限を越えて書きかけの内容を再利用しない。

## 受入条件

- [ ] 通常の小4は3人、合同練習内の小4は2人。小5と遠征班が各4人で重複2人なら計6人。既存予定の参加対象自体は変わらない。
- [ ] 選択した学年だけで全員になる場合は選択と最終確認の両方に明示。未選択や無許可の対象が混在した場合は未公開・未送信を表示する。
- [ ] 予約直前の同人数入れ替わり、公開後の訂正、添付失敗からの再開で誤送信と重複掲示が起きない。

## 現行コード（efdeff88）

[`components/create-info-form.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/create-info-form.tsx) ・ [`components/global-create-info-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/global-create-info-dialog.tsx) ・ [`actions/announcement-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/announcement-actions.ts) ・ [`server/announcement-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/announcement-service.ts) ・ [`[id]/edit-announcement-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/information/%5Bid%5D/edit-announcement-dialog.tsx)

---

## [#22 未回答への連絡を手動確認制にし、宛先の解決と回答リンク登録を一括化する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/22)

全体計画 #2　／　優先度 P1　／　前提 #16、#17

Webの現行関数で、選手本人のメールがなく家族のプロフィールから取る条件では、未回答20人で65回、75人で230回のデータアクセス。20人の模擬実行は1要求30msで約1.99秒。認証・権限判定の内部処理と配送時間は別。

## 実装範囲

- 予定の対象かつ配信許可内にいる未回答の選手だけを先に抽出し、家庭単位にまとめる。回答済みや許可外の兄弟を本文・リンクに含めない。通知先がない家庭は運営の個別対応に残す。
- 送信前に氏名・人数・家庭数・通知可能数・宛先なし・文面・前回催促時刻を確認する。主操作は「2家庭に通知する」など実数を出す。自動催促は行わない。
- 手動確定直前に回答・対象・権限・通知先を再照合。変化があれば送信を止めて宛先を作り直し、残りの家庭にも再確認まで送らない。中止・受付終了後は送信しない。
- WebのServer ActionとiOSのRESTから同じ判定と一括処理を使う。家庭、プロフィール、メール候補、トークン登録の1人ごとの直列処理を解消する。

## 受入条件

- [ ] 未回答2人のうち通知可能1家庭、宛先なし1家庭。確認中に通知可能な子が回答したら未送信で更新され、送信ボタンが無効になる。
- [ ] 通知可能な家庭が残る場合も再確認を待つ。複数の未回答の兄弟、全員回答済み、権限失効、二重タップを両経路で確認する。
- [ ] 20人・75人でデータアクセス回数を再計測し、1人増えるごとに3要求増える構造がない。外部送信はテスト用の代替先で検証する。

## 現行コード（efdeff88）

[`actions/event-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/event-actions.ts) ・ [`remind/route.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/api/events/%5Bid%5D/remind/route.ts) ・ [`lib/mail-utils.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/mail-utils.ts) ・ [`lib/push-notification.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/push-notification.ts) ・ [`Events/EventDetailView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Events/EventDetailView.swift)

---

## [#23 配信管理を「要確認・予約・履歴」で整理し、失敗した宛先だけを再送する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/23)

全体計画 #2　／　優先度 P1　／　前提 #17、#21、#22

公開できたか、通知を受け付けたか、相手が見たか、出欠を回答したかを分ける。配信担当が次の操作を判断できる一覧にする。

## 実装範囲

- 要確認を先に表示し、予約、履歴を絞り込めるようにする。初期表示は件名、対象の要約、状態、日時、必要な件数だけ。問題がないときに警告や成功率グラフを常設しない。
- 詳細でアプリへの公開、チャネルごとの受付・失敗・結果不明、通知先なし、既読、回答を区別し、関連する予定へ進める。履歴はページ単位、宛先別明細は権限確認後に取得する。
- 予約の変更は予約を取り消して下書きに戻し、公開日時と対象を再確認する。権限・所属・重複条件が変わった予約には保留理由と「宛先を選び直す」を示す。
- 失敗のみ件数付きで再送。現在の権限と元の宛先を照合する。成功先と新規宛先に送らず、応答不明なら結果を先に照会する。

## 受入条件

- [ ] 公開成功・メール1件失敗で「失敗した1通だけ再送」を実行し、予定・掲示・成功済み通知が増えない。
- [ ] 未連携、通知先なし、端末未許可、送信失敗、配信状況不明が混同されない。手渡し記録だけで通知先なしが解消しない。
- [ ] 権限変更で予約が保留され、下書きに本文と修正箇所が残る。更新は実行中の配信だけに絞り、戻ると検索条件が復元される。

## 現行コード（efdeff88）

[`information/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/information/page.tsx) ・ [`[id]/read-stats.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/information/%5Bid%5D/read-stats.tsx) ・ [`server/announcement-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/announcement-service.ts) ・ [`server/read-status-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/read-status-service.ts) ・ [`server/event-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts)

---

## [#24 予定・お知らせの添付を個別に再試行できるようにし、容量上限とメモリ使用量を見直す](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/24)

全体計画 #2　／　優先度 P2　／　前提 #3

画面は50MBまで選べるが、WebのServer Actionsには10mbの制限がある。iOS向けAPIを含め、実際に配送できる条件と表示を揃える。現行Drive転送ではファイル全体をメモリに読み込む。

## 実装範囲

- 経路ごとの上限と実行環境を調べ、サポートする上限を共通化する。50MBの維持を前提に単純に全体の上限を引き上げない。選択直後に容量・形式を検証する。
- ファイル単位で進捗、失敗、再試行、取り消しを示す。入力した本文と成功済み添付を保ち、公開前には残った失敗が分かるようにする。
- 添付転送を予定保存と分け、分割・ストリーム転送等で同時数と最大メモリを抑える。下書きの破棄、権限失効、中断時に孤立したファイルが残らないようにする。

## 受入条件

- [ ] 上限直下・直上、複数ファイルの途中失敗、再送、チーム切替で正しい結果を表示し、本文や既存の添付を失わない。
- [ ] 予定一覧やお知らせ一覧ではファイル本体を取得しない。Web・iOSで実効上限と処理時のメモリ・転送時間を記録する。

## 現行コード（efdeff88）

[`ui/file-upload.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/ui/file-upload.tsx) ・ [`actions/drive-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/drive-actions.ts) ・ [`files/route.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/api/files/route.ts) ・ [`lib/google-drive.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/google-drive.ts) ・ [`next.config.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/next.config.ts)

---

## [#25 運営の入口を選手検索と要対応に絞り、名簿は氏名・学年・家族連携だけを先に表示する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/25)

全体計画 #2　／　優先度 P1　／　前提 #3、#4

現在は選手全件、班、招待、家庭と保護者の情報を一覧の前に取得する。仮想スクロールは残し、取得量も画面サイズに合わせる。比較試作では80人で45.3→8.0 KiB、300人で166.7→8.0 KiB。先頭50件のみの試作であり、実際の連携判定を含めて再計測する。

## 実装範囲

- 運営は選手名を起点にする。検索、学年・在籍状態・家族連携の絞り込み、登録を上部に置く。未連携、招待期限切れ、通知先なしを別の要対応条件として該当行へつなぐ。
- 初期は在籍者50件以内、表示は氏名・学年・家族連携の3項目。安定した並びとページ取得を用い、検索は全在籍者に適用する。アーカイブは選択時に取得。
- 連携状態は実際のアカウントとの紐付けで判定。家族IDの存在や招待の発行だけで連携済みにしない。ID一覧を長いURLで渡さず、表示範囲の状態を一括取得する。
- PCは一覧と詳細、スマホは行から詳細に進む。生年月日・班・通知先・招待操作・編集は選択後に表示。保存後は該当行と件数を更新する。

## 受入条件

- [ ] 300人中51人目以降の氏名検索ができる。詳細から戻って検索・絞り込み・位置が戻り、条件外になった場合は理由が分かる。
- [ ] 先頭画面が全員の連絡先、招待情報、退会済み選手、個別の編集フォームを取得しない。通知先なしと未連携が独立して絞れる。
- [ ] 80人で18→12要求、298→169msだった比較試作を参考に、80人・300人の要求回数、JSON量、応答時間、最長URLを再計測する。

## 現行コード（efdeff88）

[`members/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/page.tsx) ・ [`members/member-list.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/member-list.tsx) ・ [`members/members-groups-client.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/members-groups-client.tsx) ・ [`_components/team-member-list.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/team-member-list.tsx) ・ [`components/member-detail-modal.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/member-detail-modal.tsx)

---

## [#26 選手登録を氏名と生年月日の2項目にし、4月1日生まれを含め学年を正しく計算する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/26)

全体計画 #2　／　優先度 P0　／　前提 #25

登録画面で学年が自動表示され、登録後は本人の詳細から招待に進めるようにする。年度の開始日と同学年になる生年月日の区切りを別に扱う。

## 実装範囲

- 氏名と生年月日を入力し、基準年度・チームの学年設定に沿った学年を即時表示する。通常登録で保護者メール、手入力の学年、配信権限や招待先を必須にしない。
- 日本の学校学年を使う場合は4月2日から翌年4月1日までを同学年とする。年度開始日をそのまま誕生日の区切りに使わない。年度・学年ラベルは同一設定内で再利用する。
- 同姓同名なら既存選手との違いを確認。生年月日が異なれば別人として登録可能にし、両方一致なら既存詳細へ誘導する。連打・再試行で重複登録しない。
- 登録後に該当選手の詳細を開き、同一画面で招待を発行できるようにする。基本情報の更新、退会・保管、復帰、完全削除を分け、通常編集で家族の役割を変更しない。

## 受入条件

- [ ] 2026年度の小学校設定で2016/3/31と4/1生まれは小5、4/2生まれは小4。2027年度は順に小6・小6・小5。無効日・うるう日・年度切替も試験する。
- [ ] 既存の卒業年度と新計算の差を事前に一覧化し、既存選手を無確認で書き換えない。過去の対象や回答を変えない。
- [ ] 1人の追加で名簿の全件取得・全員同期を行わない。Web・iOS・CSV・年度更新で同じ判定例を共有する。

## 現行コード（efdeff88）

[`lib/grade-logic.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/grade-logic.ts) ・ [`lib/grade-logic.test.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/grade-logic.test.ts) ・ [`components/member-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/member-dialog.tsx) ・ [`members/actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/actions.ts) ・ [`actions/member-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/member-actions.ts) ・ [`Core/GradeLabel.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Core/GradeLabel.swift)

---

## [#27 選手の招待リンクを発行し、保護者がログイン中の家族への追加を確定できるようにする](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/27)

全体計画 #2　／　優先度 P0　／　前提 #26、#14

主な受け渡しはLINEなどの個別トークへの招待リンク貼り付け。下の子の入団時に、保護者が既存の家族を確認して追加できるようにする。

## 実装範囲

- 運営は選手詳細で「招待リンクを発行」「招待リンクをコピー」を使える。未発行・発行済み・コピー等の取得操作・期限切れ／無効・連携済みを区別する。実際の送信や既読を推測しない。再発行と無効化をリンク管理にまとめる。
- 招待を出した対象選手を固定し、同じメールの未使用招待へ別選手を自動で混ぜない。期限は既存運用と照合し、試作の7日間を固定しない。再発行後は旧リンクを使えないようにする。
- 保護者は招待された選手・チーム・学年、ログイン中の家族と連携中の子を確認して「この家族に追加」を確定。別の家族での再ログインと初回家族の開始を用意する。
- 使用済み判定と家族連携を同一処理で確定し、通信失敗時は現在の連携を照合する。QR・コード経由でも同じ対象確認を行う。運営側は該当行、家族側は追加した選手だけを更新する。

## 受入条件

- [ ] 上の子が連携済みの家庭で下の子だけを追加でき、既存の兄弟関係・出欠を保つ。管理者が保護者に代わって追加先を決めない。
- [ ] 期限切れ、無効化、再発行、二重タップ、別の2家庭がほぼ同時に確定するケースで二重連携が起きない。
- [ ] 発行・コピー・手渡しだけで未連携が解消しない。連携済みでも通知先がなければ別の対応として残る。

## 現行コード（efdeff88）

[`actions/member-invite-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/member-invite-actions.ts) ・ [`[token]/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/invite/member/%5Btoken%5D/page.tsx) ・ [`members/invitation-manager-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/invitation-manager-dialog.tsx) ・ [`server/family-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/family-service.ts) ・ [`migrations/20260618000000_add_family_claim_rpcs.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/migrations/20260618000000_add_family_claim_rpcs.sql) ・ [`migrations/20260618020000_add_ios_invitation_rpcs.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/migrations/20260618020000_add_ios_invitation_rpcs.sql)

---

## [#28 名簿CSV取込で反映前に行別差分を確認し、未保存の成功表示をなくす](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/28)

全体計画 #2　／　優先度 P1　／　前提 #25、#26

Webの bulkManageMembers は権限確認後に仮の成功結果を返している。現在の編集用CSV・出力を保ちながら、取込の結果を実際の保存内容と一致させる。

## 実装範囲

- 永続化を検証できるまで未実装経路の実行と成功表示を止める。ファイル選択時だけ処理を読み込み、文字コード・列・必須値・重複・日付・チームと権限を検証する。
- 新規、更新、変更なし、要修正を行番号とともに表示。更新は同一チームの選手IDで照合し、氏名だけで結合しない。CSVにない選手を削除しない。退会・削除がある場合は通常の追加更新から分けて影響を確認する。
- 取込単位で全行の反映または全行未反映を保証する案で実装を検討する。分割送信の途中失敗に備え、重複実行の防止、訂正用の行別エラー、再検証を用意する。
- 確定した追加・更新件数を再読込して照合する。招待の発行・配信は別操作とし、CSV処理から自動送信しない。標準出力に非共有時刻や不要な招待情報を加えない。

## 受入条件

- [ ] 不正行・未指定IDの更新・他チームのID・確認後の権限失効・途中の通信断で、未保存の行を成功に数えない。0件変更と保存失敗を区別する。
- [ ] 50件の境界をまたぐデータを再試行し、保存件数、名簿、画面の結果が一致して重複がない。WebとiOSの既存の列・意味の差を確認する。

## 現行コード（efdeff88）

[`components/csv-manager.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/csv-manager.tsx) ・ [`components/csv-group-manager.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/csv-group-manager.tsx) ・ [`actions/member-invite-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/member-invite-actions.ts) ・ [`Members/MemberImportView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Admin/Members/MemberImportView.swift)

---

## [#29 班の一括同期を差分更新に変え、変更のない所属と手動班を保つ](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/29)

全体計画 #2　／　優先度 P0　／　前提 #3、#7

現行の一括同期は1人ずつ4読取と削除・再登録を行う。変更なしの合成データでも80人482要求、300人1,802要求。80人は1要求30msの模擬実行で約7.34秒。既存の卒業生一括保管とは分けて改善する。

## 実装範囲

- 画面側と共通アクション側にある同期処理を揃える。チーム設定・年度・在籍者・班の階層・現在の所属を一括で扱い、必要な追加と解除だけを整合性の取れる単位で反映する。
- 学年・役割による自動所属と任意の手動班を区別する。親子班は含まれる範囲を明示し、重複を除く。選手1人の編集で全員の再同期を呼び出さない。
- 所属変更前に影響する選手、予約への影響、追加・解除件数を出す。公開済みの履歴を変えず、宛先が変わる未公開予約だけ再確認へ回す。変更だけで連絡を再送しない。

## 受入条件

- [ ] 80人・300人で変更なしなら追加・削除0件。全員の自動学年班が変わる例では各人の旧班を1件解除し新班を1件追加、同じ更新を再実行すると0件。
- [ ] 手動班、親子班、卒業済み、別チームの所属を保全し、途中失敗で旧所属だけ消えない。プレビューから条件が変わった場合は再確認する。
- [ ] 人数比例のサーバー・DB間往復を解消。300人で3秒以内、次段階1秒以内を目標に要求数・書込件数・実行時間を記録する。

## 現行コード（efdeff88）

[`members/actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/actions.ts) ・ [`actions/member-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/member-actions.ts) ・ [`members/members-groups-client.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/members-groups-client.tsx) ・ [`members/group-list.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/group-list.tsx) ・ [`actions/group-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/group-actions.ts)

---

## [#30 年度更新で進級・卒業・配信担当の差分を確認し、適用日から切り替える](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/30)

全体計画 #2　／　優先度 P1　／　前提 #8、#26、#29、#19

進級は自動計算し、運営は卒業候補と担当者の配信先だけを見直せるようにする。3月に確定しても、その場で当年度の名簿・権限を変えない。

## 実装範囲

- 適用日、進級人数、卒業候補、例外を先に表示。継続する子は卒業候補から外せる。保管後も家族・出欠・過去の配信記録を保持し、誤りは復帰できるようにする。
- 学年別の配信許可は担当者ごとに今年度と新年度候補を並べ、管理者が確認して確定する。全体一斉と各班は個別に確認し、候補表示だけで付与しない。
- 確定内容と適用日を保持し、名簿・権限の変更があれば差分の再確認まで適用を保留。適用処理は安全に再実行でき、途中の状態を公開しない。
- 新年度の下書き件数を必要時だけ表示する。新しい配信担当が対象を確認してから公開する。担当交代時は管理者が引き継ぎ、旧担当に許可外の氏名を出さない。

## 受入条件

- [ ] 7人進級・1人卒業候補、うち継続例外あり／なしを検証。学年別許可の小4・小5→小5・小6は管理者の確認を経て初めて確定する。
- [ ] 3月中の確定、3/31末、4/1適用後をJSTで確認。再実行・競合・失敗復旧で名簿と権限が混在せず、過去の分母を保つ。
- [ ] 年度をまたぐ4回で、3月分の通知を再送せず、4月分は新しい対象と担当の確認まで下書きに残る。先行公開の可否を暗黙に確定しない。

## 現行コード（efdeff88）

[`settings/archive-members-dialog.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/settings/archive-members-dialog.tsx) ・ [`settings/grade-config-editor.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/settings/grade-config-editor.tsx) ・ [`actions/member-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/member-actions.ts) ・ [`server/team-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/team-service.ts) ・ [`archive/route.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/api/teams/%5Bid%5D/archive/route.ts) ・ [`lib/grade-logic.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/grade-logic.ts)

---

## [#31 チーム設定と定型の管理を必要時に開き、引き継ぎ・削除を日常操作から分ける](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/31)

全体計画 #2　／　優先度 P2　／　前提 #4、#8

現行のチーム設定では画面を開くと4種類のテンプレートと管理者一覧を取得する。日常の設定、作成時に使う定型、所有者の重要操作を分けて読み込む。

## 実装範囲

- チームの基本情報・年度と学年・回答締切後の案内・定型・担当者管理を目的別に開く。未使用のタブは初期取得しない。配信権限の画面は共通の設定先に統一する。
- 定型は予定、会場、説明文、お知らせの種類ごとに必要な分を表示。管理者が作成・複製・改訂・無効化できる。変更は今後の入力に適用し、既存の予約や公開済み内容を書き換えない。
- 所有権の引き継ぎと組織削除はオーナー専用の別経路にする。対象チーム・変更先・取り消せる範囲を確認する。通常のスタッフ権限変更から所有者を変えない。

## 受入条件

- [ ] 基本設定だけを開いてテンプレート4種の要求が発生しない。チーム切替後に前の候補・未保存値が混ざらない。
- [ ] 定型変更前に公開した予定の本文・対象・締切が保たれ、入力中の内容を無確認で上書きしない。
- [ ] 一般管理者、オーナー、兼任者の入口・実行権限が一致する。重要操作は合成データでキャンセル・失敗時の復帰を確認する。

## 現行コード（efdeff88）

[`settings/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/settings/page.tsx) ・ [`settings/settings-client.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/settings/settings-client.tsx) ・ [`settings/template-tab.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/settings/template-tab.tsx) ・ [`actions/template-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/template-actions.ts) ・ [`actions/team-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/team-actions.ts) ・ [`server/team-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/team-service.ts)

---

## [#32 組織横断のシステム管理をチーム運営から分離し、組織・履歴を検索できるようにする](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/32)

全体計画 #2　／　優先度 P2　／　前提 #4

システム管理者専用の入口を維持し、対象の組織を誤認せずにプランやメール利用設定を確認できるようにする。各チームの選手名簿・家庭の備考を通常表示に含めない。

## 実装範囲

- 組織一覧では組織名・利用設定・必要な件数と操作を表示し、検索とページ切替に対応する。操作履歴は開いた時に対象組織・期間・操作で絞り込む。
- プランやメール機能の変更時だけ、対象組織・変わる内容・影響する連絡・適用時点を確認。保存中の重複実行を防ぎ、確定した値を該当行へ戻す。
- システム管理の権限をチームの運営・オーナー権限と分ける。全組織のデータやログを通常利用者の共通レイアウトに含めない。

## 受入条件

- [ ] チーム管理者・オーナーには組織横断の操作が表示されず、データ取得もできない。
- [ ] 一覧表示時には操作ログ・個別家庭情報を取得せず、失敗時に変更前の値と再試行方法が分かる。
- [ ] 合成した2チームで別組織に影響がないこと、一覧へ戻ったときの検索条件・位置、確定済み操作の履歴を確認する。

## 現行コード（efdeff88）

[`super-admin/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/super-admin/page.tsx) ・ [`super-admin/admin-team-row.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/super-admin/admin-team-row.tsx) ・ [`super-admin/audit-logs-tab.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/super-admin/audit-logs-tab.tsx) ・ [`actions/super-admin-actions.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/super-admin-actions.ts)

---

## [#33 統計をDBで集計し、回答率・参加予定・未回答の分母をWebとiOSで揃える](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/33)

全体計画 #2　／　優先度 P1　／　前提 #3、#7、#16

Webは6か月前以降の全出欠と選手を読み込み、端末で集計する。既存のiOS用 get_team_stats も含め、対象・期間・数値の定義を揃える。300人×120回の試験で27,000回答のJSONは1,940,051バイト、既存集計SQLの応答は21,542バイト。圧縮前の比較でDB処理時間は別に評価する。

## 実装範囲

- 開催回の確定対象と、期間・種別・学年・班・選手の絞り込みとの共通部分を分母にする。期間の開始と終了を明示。将来の回・中止・再回答待ち・対象ゼロ・卒業後の扱いを揃える。
- 回答率と参加予定を分ける。出席のみと遅刻・早退を含む人数も区別し、当日のチェック状況を実参加に読み替えない。未回答から対象者へ進み、連絡可能な家庭と通知先なしを分ける。
- 権限確認済みの集計を両クライアントから利用する。既存SQLの全組み合わせ処理と検索条件の実行計画を検証し、一覧には集計済みの値と表示に必要な候補だけを返す。グラフも利用時だけ読み込む。

## 受入条件

- [ ] 8人在籍、学年4人＋班4人、重複2人、出席4人で残り未回答なら回答率4/6＝約66.7%。別ケースで遅刻・早退は参加予定に含み欠席は回答済みだけに含む。
- [ ] 対象ゼロは「対象なし」。卒業後・年度変更後も過去の数値が保たれ、WebとiOSで一致する。
- [ ] 80人×24回と300人×120回で出欠明細を丸ごとクライアントに渡さず、応答量とSQL実行時間の両方を比較する。

## 現行コード（efdeff88）

[`stats/page.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/stats/page.tsx) ・ [`stats/charts-client.tsx`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/stats/charts-client.tsx) ・ [`migrations/20260618040000_add_team_stats_rpc.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/migrations/20260618040000_add_team_stats_rpc.sql) ・ [`migrations/20260617000000_add_attendance_summary_rpc.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/migrations/20260617000000_add_attendance_summary_rpc.sql) ・ [`Dashboard/DashboardView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Admin/Dashboard/DashboardView.swift)

---

## [#34 iOSの家族ホーム・予定・回答を共通仕様へ移し、保存後の全件読込をなくす](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/34)

全体計画 #2　／　優先度 P1　／　前提 #11、#12、#13、#14、#15

SwiftUIの予定一覧は説明・位置・添付を先に取得し、回答後に家族の出欠を再取得する。詳細では保存結果の後に名簿・出欠・集計を読み直すため、必要な表示だけを更新する。

## 実装範囲

- 家族の入口は未回答優先、次の集合へ切替。予定・お知らせは概要を期間またはページ単位で読み込み、詳細を開いた時に説明や添付を取得する。権限のない管理機能を読み込まない。
- 回答APIの確定値・版を利用して開催回×子の行だけを更新する。初回出席・欠席は即時、遅刻・早退・変更・共有備考は明示保存。保存成功後の全名簿・全回の出欠・集計の連続読込をなくす。
- 家族、リンク、共有名簿、担当時刻の返却範囲をWebと揃える。通知や招待リンクから目的の画面へ移動し、認証や家族切替後に対象を再確認する。
- 復帰・購読・手動更新で同じ取得を重ねない。家族連携・権限変更時はキャッシュを失効し、未保存入力と最新値の競合を扱う。

## 受入条件

- [ ] 兄弟の片方だけを変更し、一覧・詳細・別端末の表示と残数が一致する。保存1回で無関係な名簿・全予定の再取得0回。
- [ ] 実機またはシミュレーターで通知からの遷移、家族追加、機内モードと復帰、文字サイズ拡大、VoiceOverを確認し、環境と未確認項目を記録する。
- [ ] Webからの変更・中止、新旧API応答、権限の異なる2人の画面を検証し、旧クライアントに非共有時刻や別家庭の情報を渡さない。

## 現行コード（efdeff88）

[`attendance/ContentView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/ContentView.swift) ・ [`Events/EventListView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Events/EventListView.swift) ・ [`Events/EventDetailView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Events/EventDetailView.swift) ・ [`Core/AttendanceResponseView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Core/AttendanceResponseView.swift) ・ [`Announcements/AnnouncementListView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Announcements/AnnouncementListView.swift) ・ [`Family/FamilyView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Family/FamilyView.swift)

---

## [#35 iOSのコーチ・管理画面を共通の配信権限、名簿、年度処理に合わせる](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/35)

全体計画 #2　／　優先度 P1　／　前提 #8、#20、#23、#27、#29、#30、#33

ネイティブ側に独自の対象判定・大量取得・一括処理が残らないようにする。既存のSwiftUI画面とWebへ引き継ぐ操作を棚卸しし、共通のサーバー処理を使う。

## 実装範囲

- 権限のあるチームと機能だけを表示し、日付から予定概要・回答数、氏名から名簿3項目・選手詳細へ進む。通常の出欠表からチェック操作を外す。
- 予定作成・繰り返し・変更・中止・お知らせ・催促では共通の対象プレビューと確定処理を使う。予約・失敗時の状態も揃え、独自のロール判定や個別送信が残らないようにする。
- 選手・班・卒業生・招待の全件を初期読込しない。生年月日の学年判定、家族連携、差分同期、年度適用、集計を同じ契約で扱い、1件の保存や復帰で全体を再取得しない。
- Webへ引き継ぐ既存機能は対象チームと戻り先を保持する。旧版が新しい状態を表現できない場合は、権限や保存内容を広げずに更新方法を伝える。

## 受入条件

- [ ] 一部学年だけの担当、全対象をカバーする別担当、権限失効、3月と4月をまたぐ練習でWebと同じ操作可否・人数になる。
- [ ] 家族連携、CSV、所属差分、統計で同一の合成データを使用し、結果と再取得範囲を比較する。
- [ ] Xcodeでのビルド・対象端末・通信回数・画面遷移を記録する。Webのみの検証でiOSを完了扱いしない。

## 現行コード（efdeff88）

[`Core/AdminAccess.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Core/AdminAccess.swift) ・ [`Admin/AdminHomeView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Admin/AdminHomeView.swift) ・ [`Events/EventFormView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Events/EventFormView.swift) ・ [`Admin/AnnouncementFormView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Admin/AnnouncementFormView.swift) ・ [`Members/MemberAdminViewModel.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Admin/Members/MemberAdminViewModel.swift) ・ [`Dashboard/DashboardView.swift`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/ios/attendance/attendance/Features/Admin/Dashboard/DashboardView.swift)

---

## [#36 主要クエリの実行計画を比較し、取得範囲・インデックス・キャッシュを見直す](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/36)

全体計画 #2　／　優先度 P2　／　前提 #3、#11、#29、#33

通信回数を減らしたことでDB内部の走査や書込が増えていないかを確認する。既存の複合インデックス・一意制約を把握し、実行計画に根拠のある変更だけを行う。

## 実装範囲

- ホームの未回答、カレンダー、既読数、名簿、対象別集計、配信宛先、一括同期を対象に、合成データで実行計画・走査行数・応答量・時間・書込件数を比較する。
- 家族とスタッフ兼任で実際の行単位の閲覧条件を再現する。チーム・年度・家族・役割・許可範囲でキャッシュを分け、変更時の失効を検証する。
- 予定のチーム×開始日時、選手のチーム×状態、家族・班、出欠の予定×選手の既存索引を確認する。重複候補は一意性や他処理の利用状況を確認し、必要な制約を維持する。
- 実測で改善する場合に限り移行手順と復旧方法を用意する。変更不要なら比較結果を残す。

## 受入条件

- [ ] 20・80・300人と最大120予定で、結果の一致、DB側の処理時間とサーバー側の要求数を別に記録する。
- [ ] 権限や年度の切替直後に前の家庭・担当者の情報が返らず、未読・取消・再回答が更新される。
- [ ] 書込負荷、同時回答、班更新を検証し、出欠の開催回×選手の一意性を保つ。分析用の本番データ複製は不要。

## 現行コード（efdeff88）

[`supabase/schema.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/schema.sql) ・ [`lib/fetchers.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.ts) ・ [`server/attendance-service.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/attendance-service.ts) ・ [`migrations/20260617000000_add_attendance_summary_rpc.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/migrations/20260617000000_add_attendance_summary_rpc.sql) ・ [`migrations/20260618040000_add_team_stats_rpc.sql`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/migrations/20260618040000_add_team_stats_rpc.sql)

---

## [#37 3つの立場をまたぐ受入テストと、既存データを保つ段階移行を検証する](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37)

全体計画 #2　／　優先度 P1　／　前提 #3、#4、#7、#8

各機能の実装中から横断シナリオを準備し、全体計画の完了時にWeb・PWA・iOSの結果を照合する。画面試作やローカルの比較数値は本番移行の完了条件に代用しない。

## 実装範囲

- 既存の対象未指定予定、備考、確認履歴、卒業年度、家族招待、予約通知、既存マネージャー権限を棚卸しする。差分を事前に確認できるようにし、共有範囲や配信許可を自動で広げない。
- 互換データの追加、移行の予行、旧新の結果比較、画面の段階切替、旧取得・重複配信経路の廃止という順で、失敗時の停止・復旧・再実行手順を残す。
- 代表シナリオを共通の合成データで用意する。公開→家族の回答→コーチの再確認→未回答者への手動連絡→通知失敗分の再送→運営の未連携対応までをつなぐ。
- スマホ・PC・低速回線、画面拡大、キーボード、支援技術、オフライン復帰、兼任者のチーム切替を検証。初期JS・事前取得・実通信・保存後更新・バッチを同条件で比較する。

## 受入条件

- [ ] 8人在籍・合同練習6人で、回答4→5、未回答2→1、連絡可能1家庭→0家庭が3つの画面で一致する。本人リンクは本人分だけ、対象家庭は全対象の共有3項目だけを見られる。
- [ ] 3回公開、1回だけ会場変更、再回答、中止、権限変更・同時回答、予約実行、失敗1件の再送を通して、重複・誤送信・履歴消失がない。
- [ ] 兄弟連携の競合、4/1生まれ、3月／4月分割、卒業からの復帰、年度更新再実行で過去の記録が変わらない。
- [ ] 全体計画の各項目とPR・計測条件・合否・実機未検証事項を照合する。旧版混在時の互換性と巻き戻しをテスト環境で確認する。

## 現行コード（efdeff88）

[`lib/attendance-policy.test.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-policy.test.ts) ・ [`lib/grade-logic.test.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/grade-logic.test.ts) ・ [`lib/fetchers.test.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.test.ts) ・ [`lib/permissions.test.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/permissions.test.ts) ・ [`lib/push-notification.test.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/push-notification.test.ts) ・ [`vitest.config.ts`](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/vitest.config.ts)

---
