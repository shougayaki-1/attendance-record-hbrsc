# C｜既存実装・技術資産の再利用台帳

2026-12-30 第2次調査。基点：main `a10b833d7775cfa631035349197c400fefbaabae`（#54まで）；仕様：`5f78c7404febadc6797a0c5b253930028179e3ea` の docs/attendance-web-final（#38）。前回UI監査とは違い、部品が実際にどの処理へ繋がるかと、何を再実装しなくてよいかを分類する。現行ソースと保存済み試験・GitHub比較メタデータの読取りのみ。試験再実行、製品変更、DB操作、外部配送、本番変更はしていない。#54のマージや配備済みという事実と、全業務が正式受入済みという意味は別。

## 1. 再利用判定の定義・分母

- **そのまま**：業務の意味が変わらない部品。表示変更、統合時の再検証は必要。
- **修正**：用途を保ち、正規データ契約に接続し直す。一律に旧APIを延命する意味ではない。
- **部分**：中の純粋処理、表示、適合するテスト等だけ選別して利用。丸ごと移植しない。
- **廃止**：新Webの通常業務から旧判断・入口をなくす。履歴、リポジトリ、既存DBを消す指示ではない。
- **新規**：既存の通常機能を流用できない欠落する契約/接続/業務。下記の現行ファイル分母とは別。
- **境界B**：保護・本人確認・権限・アクセス提供・外部配備等の要件と独立レビューを要する範囲。内容の調査・実装方法・判定は本担当外。B付き行の「そのまま」も、今回変更しない・基盤継続の意味に限る。新仕様との適合は未判定。

静的ファイル数（テスト除外）：src計291。actions 17、server 12、lib 35（直下22＋attendance-next 13）、features 15、app 113うちServer Actions 4、components 88（直下51＋attendance-next 2＋ui 35）、types 3、utils 3、hooks 1、env/middleware/instrumentation等4。以下は **backend/業務計算79＋製品Action4＝83ファイル** と **共通UI88ファイル** の重複しない171ファイルを分類する。実装完成率ではない。app残109（画面・HTTP等）と他11はディレクトリ単位で扱う。テストは src42＋scripts/attendance-local 4＝46ファイル（件数/成功数ではない）。PRは14本別分母。

| ディレクトリ | 方針・オーナー | 注意 |
|---|---|---|
| src/lib/attendance-next, src/app/attendance-next, src/features/attendance-navigation | #54を継承し #8/#7/#10/#18/#4 | 本当に動く限定S01と未接続部品を区別。別の新DBを作らない。 |
| src/actions, src/server, src/app/**/actions.ts | #8契約、領域ごと#25/#14/#7/#10/#18/#17/#30 | 同名処理を1つのサービスに集め、UIと旧HTTPを両方生かすことを目的にしない。 |
| src/app/api（18ルート）と appの他route / iOS | 旧クライアント互換は非目標。新Web内部は必要な場合のみ単一契約へ | 外部連動、既存公開入口、保護Bの扱いは別担当。ルート一括削除や新アクセス提供はしない。 |
| src/components, src/features | #4 UI基盤・#各業務 | 純粋部品/値/表示状態を継承。旧サーバー呼出し付きモーダル・試験データ直結をそのまま利用しない。 |
| src/types, supabase/migrations | #8が一人で統合管理 | 旧型3ファイルを新IDの代用品にしない。実DBの確認や移行・削除の指示ではない。B |
| src/utils, env, middleware, instrumentation | 基盤継続・#8/#3、B | 配備・接続・アクセスの適合性は別レビュー。不審な独自迂回経路を追加しない。 |
| public, next.config, scripts/perf, .github/workflows | #3/#5/#37 | 生成資産とソース区別、キャッシュ/版本/実測。性能用スタブは製品に配置しない。 |
| scripts/attendance-local と tests | #3/#37＋領域担当 | 合成DBを使う再訪証跡を再利用。試験専用の供給元・起動処理は製品に持ち込まない。 |
| supabase/schema.sql / migrations全15本 / docs/db-review | #8 | #54の新版migrationを正本候補として発展。旧ダンプ、設計候補SQL、試験SQLを別の正本として並行適用しない。B |

## 2. #54の正規業務パスと未接続契約（83ファイル、第一表）

### 2.1 新通常業務13ファイル

注：下記パスは src/lib/attendance-next 配下。既存テスト名は対応する `*.test.ts` が存在するもの、および docs にある試験証跡である。

| ファイル | 判定 | 主要関数・現行根拠／理由・依存・受入 |
|---|---|---|
| answer-values.ts | そのまま | validAnswerValue, validAnswerRead, sameAnswerValue。普通回答値の検証、表示と保存の共通。#10。新値追加時だけ契約改訂。next-answer-form/ordinary-data-boundaryテスト再利用。 |
| current-roster-display.ts | 廃止 | projectCurrentRosterDisplay：旧名簿表示を新表示型へ寄せる橋。members/member-list.tsx:49-51で使用、履歴の供給元ではない。#25切替後に旧橋の責務終了。current-roster-display.test.ts は表示比較のみ。 |
| data-port.ts | 修正 | RosterRead/ReadResult/AnswerSaveCommand/AttendanceDataSource。readRoster・readSchedule・readAnswer・commitAnswerが普通データの核（28-45行）。#8唯一の共通契約を拡張。名簿更新/予定変更/共有/訂正を新fileで独立契約化し、型の変更は集約。 |
| event-persistence-values.ts | 部分 | planAnswerCommit、planTargetSet、finalSnapshot、planFinalAnswerCorrection。業務差分・対象世代・履歴の純粋計画。通常Actionから参照されていない。#7/#10/#30。純粋テストを唯一の意味の検証に使い、DBの実処理と実装を二重管理しない。 |
| event-record-values.ts | そのまま | recordedCounts、summarizeResponseValues、回答/対象/確定記録の型。現在の回答と開催後の確定値を表現、#7/#10/#30。実際の集計はDBから取得し画面で見える行だけを足さない。 |
| event-row-values.ts | 部分 | finalRecordFromRows、currentCountsFromRows、finalCountsFromRows、historyIndexが矛盾や未供給を扱う純粋投影。event-persistence-valuesを経由するが正規画面には未接続。#30の集計・訂正に利用、行の完全性を契約で確認。 |
| occurrence-publication.ts | 部分 | resolveTargets、planOccurrencePublication、planOccurrenceTargets。複合条件・開催日の名簿・固定/追従を扱う純粋な計画候補（通常製品ソースからのimportなし）。#7/#18。既存SQLの通常公開とは別なので、この関数を呼べば公開が完成するわけではない。occurrence-scenarios.test.ts等に同じfixtureで実結果を照合。 |
| ordinary-data-boundary.ts | そのまま | ordinaryDataBoundary：型付き保存＋独立読戻し、不明/取得未確認、50以下ページ範囲チェック（37-45行）。app/attendance-next/actions.ts:47から実使用。#8/#10。名簿等の新更新も結果を確定する共通パターンを踏襲。 |
| ordinary-datetime.ts | そのまま | validDate、validInstant、schedulePeriod、academicYear。JST・年度評価の共通値。#7/#18/#25/#30。日付境界のfixtureを固定。 |
| postgres-row-adapter.ts | そのまま | rosterRowsToRead、scheduleRowsToRead、answerRowToRead。DB取得行から正規契約に変換。#8/#5。50件初期表示＋カーソルを維持。postgres-row-adapter.test.ts。 |
| postgres-source.ts | 修正 | ordinaryPostgresSource：現行Actionsから利用。共通read/commit提供元、現在は読取と回答中心。#8。既存の型と意味を壊さず新業務用供給結果を追加。 |
| roster-display.ts | 修正 | projectNextRosterPage、projectRosterReadResult、projectConfirmedRosterYear。通常workspaceの名簿表示に前者を使う。45-65行の検索は供給済み範囲に限定。#25/#30で全体検索と正規年度の供給を追加。描画部品の再発明不要。 |
| roster-intake.ts | 部分 | planRosterIntake、rosterOnDate、gradeOnDate(72-78行)：氏名・学年・日付を計画と計算、現行通常登録Actionは別。#25/#30。学年/DOB/手動の境界試験をSQLや正式サービス結果と突合。氏名同一性は参加者IDを使う。 |

### 2.2 製品Action（4ファイル）

| ファイル（src/app/） | 判定 | 根拠・課題・依存 |
|---|---|---|
| attendance-next/actions.ts | 修正 | loadWorkspace(55-76), readSchedule/readAnswer/saveAnswer(78-86), registerTeam(88-96), publishEvent(97-103) に正規DB呼出し。#54で製品縦パス成立。#8/#25/#18/#10、B。名前のみのチーム登録、就業後の名簿/予定更新、共通読取追加が必要。巨大な一括loadWorkspaceを目的別read modelに分割する。 |
| events/actions.ts | 廃止 | toggleVerification, deleteEvent, updateEvent の旧処理。通常イベント編集と確定記録訂正を分離した新正規サービスへ #18/#30。 |
| teams/actions.ts | 廃止 | createTeam/updateTeamConfig/deleteTeam/transferTeamOwnership。旧チームと同名のsrc/actions実装が存在。#25/#8/#30。旧保存を新フォームに残さない。B |
| teams/[id]/members/actions.ts | 廃止 | addMemberSimple/updateMember、upsertGroup、syncMemberGroups、archiveMember。一覧の操作はこのファイルを使用。新登録には旧group同期や旧在籍モデルを引き継がない。#25/#7/#30。B |

### 2.3 Server層（12ファイル）

| ファイル（src/server/） | 判定 | 主要関数・理由／依存 |
|---|---|---|
| admin-client.ts | そのまま | B・既存基盤扱い。適合は独立レビュー。製品通常業務をこの層で代替しない。 |
| announcement-service.ts | 部分 | createAnnouncementForUser/updateAnnouncementForUser/deleteAnnouncementForUser（66/80/113行）。お知らせの値・編集UI用契約は再利用候補、配送と公開を分け直す。#17/#4。 |
| api-auth.ts | そのまま | B・維持・適合未判定。 |
| api-errors.ts | そのまま | 共通エラー型の基盤。api-errors.test.ts。#8。新しい保存結果は成功/不明/競合を区別して契約へ。 |
| attendance-next-data.ts | 部分 | attendanceNextData：ordinaryDataBoundaryの薄いラッパー。現在の製品Actionは直接boundaryを使う。ラッパーを新設しない。#8。 |
| attendance-next-postgres.ts | 部分 | attendanceNextPostgresSource：同じPostgresSourceの組立候補、通常Actionからは未参照。#8。配線を分裂させない。 |
| attendance-service.ts | 廃止 | updateAttendanceForUser(17行)：旧対象判定と旧回答現在値に保存。#10/#7。新履歴と世代へ。旧API互換は目的外。B |
| event-service.ts | 部分 | createEventForUser(110)、updateEventForUser(129)、deleteEventForUser(150)。日時や入力の形、フォームとの連携を選別、旧eventsへの直接書込や配送の結合は正式予定のライフサイクルへ置換 #18/#17/#7。 |
| family-service.ts | 部分 | getFamilyForUser/createFamilyForUser/mutateFamilyForUser/deleteFamilyForUser。家庭表示の操作要素のみ。個々の参加者連携・共同管理は#14/#8の新契約、旧家庭一括が正本ではない。B |
| permissions.ts | 修正 | B。チーム単位の担当・役職モード不要という新要件は独立レビューで照合。具体的実装・判定は本担当外。#8。 |
| read-status-service.ts | 修正 | markEventReadForUser/eventReadStatus/markAnnouncementReadForUser/announcementReadStatus：既読処理を新閲覧範囲付きread modelへ。#4/#17/#9。B |
| team-service.ts | 部分 | createTeamForUser(150)、updateTeamConfigForUser、listArchivableMembers、archiveMembersForUser。入力/項目処理だけ利用。旧作成カテゴリ・旧在籍/班自動生成は正規チーム作成に不要。#25/#30/#8。B |

### 2.4 旧Server Actions（17ファイル）

| ファイル（src/actions/） | 判定 | 主要関数・理由／依存 |
|---|---|---|
| announcement-actions.ts | 修正 | create/updateAnnouncement・markAsRead。#17/#4：公開確定、お知らせの取得、配送の状態を分け、新正本へ。 |
| auth-actions.ts | そのまま | B・現行の基盤維持のみ。 |
| common-actions.ts | 修正 | fetchTeamResources：旧一覧フォーム用リソース取得。#4/#18：選択チームと用途別最小取得へ。 |
| debug-actions.ts | 廃止 | デバッグ用。通常製品UIへの組み込み対象外。B |
| drive-actions.ts | 部分 | uploadFileAction/deleteFileAction：添付UI・外部ファイル運用を再利用候補とする。#17/#18、独立レビューと別承認B。 |
| event-actions.ts | 部分 | createEvent/createRecurringEvents/updateEvent/deleteEvent、toggleVerification、sendAttendanceReminder。繰返し入力・結果文言等を再利用し、保存/対象/配送を分ける。#18/#7/#17/#30。 |
| family-actions.ts | 廃止 | claimMemberAction、家族の作成/終了/招待・旧updateAttendance。旧単位の書込を新モデルに移植せず、#14/#10へ。B |
| gas-actions.ts | 部分 | sendBatchMailViaGas/sendNotificationMail/sendToGas。配送アダプターの形式のみ既存資産。#17:宛先選定や配送成否は新業務契約、実通知なし。B |
| group-actions.ts | 廃止 | upsertGroup/deleteGroup/bulkAssignGroups：旧班を更新する契約。#25は多重所属/分類/有効日を使用。 |
| member-actions.ts | 廃止 | addMemberSimple/updateMember/syncAllTeamMembersGroups/bulkArchiveMembers等。app内の重複実装も含めて#25/#30の1サービスへ。 |
| member-invite-actions.ts | 部分 | createMemberInvite/getTeamInvitations/cancelInvitation/bulkManageMembers。招待の状態UIと一括入力の形だけ再利用、参加者単位の関係/CSV保存は分ける。#14/#25。B |
| public-actions.ts | 修正 | 単発回答・対象閲覧の業務目的を#9/#10に接続。意味を確認し、旧通常保存の共用はしない。B |
| read-actions.ts | 修正 | markEventAsRead。#4/#9、server/read-status-serviceに集約。B |
| super-admin-actions.ts | 廃止 | 内部管理は初版非目標（02-technical §1.1）。通常Webの受入に含めない。B |
| team-actions.ts | 廃止 | createTeam(19)、updateTeamConfig、deleteTeam、transferTeamOwnership。旧作成は旧サービス。新Webの通常入口に残さない。#25/#30。B |
| template-actions.ts | 修正 | upsertEventTemplate/LocationTemplate/DescriptionTemplate/AnnouncementTemplate等、利用価値あるテンプレートの編集UI/保存。#18/#17、正規チーム単位で必要時に取得。 |
| user-actions.ts | 修正 | deleteAccount、regenerateCalendarToken、getMyInvitations。本人設定と共有を分離。退会等重要操作の適合は別レビューB。#4/#14。 |

### 2.5 共通ライブラリ旧直下（22ファイル）

| ファイル（src/lib/） | 判定 | 理由／依存・検証 |
|---|---|---|
| apns.ts | 部分 | 通知輸送部品を別の配備/provider要件として保留。iOS初版は非目標。#17、B。 |
| attendance-policy.ts | 廃止 | isAttendanceTarget:13-16は旧学年∨班、空で全員。#7は条件行内AND、行間OR/個別・未選択/不明/0を区別。テストは旧挙動保存に限定。 |
| attendance-utils.ts | 部分 | parseTimeString/CSV出力/ファイル名等可。indexFirstAttendance等は旧行意味へ依存。#10/#30/#25。attendance-utils.test.ts。 |
| auth-check.ts | 修正 | B・新担当契約の独立レビュー。#8。 |
| calendar.ts | そのまま | getGoogleCalendarUrl/generateICSContent/downloadICSFile。#4/#18、正規イベント値を供給。calendar.test.ts。 |
| constants.ts | 修正 | 旧TEAM_CATEGORY/ROLES/STATUS表示用定数を新用語へ。#4/#25/#10。 |
| date-utils.ts | そのまま | formatJst/isSameDayJst/shouldHideTime、date-utils.test.ts。#4/#18。表示と厳密なordinary-datetimeを分ける。 |
| fetchers.ts | 廃止 | getLayoutData:124-162等の全チーム/旧家族・リソース一括集約。#4/#5/#8。目的別read modelに置換。fetchers.test.ts は旧機能比較用。 |
| google-drive.ts | 部分 | 添付輸送部品。#17/#18、本物サービスを呼ばず合成試験。B。 |
| grade-logic.ts | 部分 | getGradeLabelForYear、calculateGraduationYearFromDob、学年定義。固定年度、基準年付き手動と境界計算に合わせる。#25/#30。grade-logic.test.ts。 |
| logger.ts | 部分 | logActivity。監査/履歴の表示とログを混同しない。#8/#30、B。 |
| mail-utils.ts | 修正 | getTargetEmails旧対象者から、#17の配信契約へ。配信先/未達を業務結果として扱う。B。 |
| messages.ts | そのまま | 共通トースト文、保存確認・未知の文言は#4/#10で調整。 |
| pdf-generator.ts | 部分 | generateInvitationPdf：資料の体裁。#14/#9の正式共有・招待条件を満たすものに限り後段活用。B。 |
| permissions.ts | 修正 | B・役職表示やチーム内担当要件を独立レビュー。#8/#4。 |
| push-notification.ts | 部分 | 既存輸送も宛先選定と分離して評価。#17、B。 |
| roster-search.ts | そのまま | normalizeRosterText/rosterSearchKey/matchesRosterSearch：氏名表記揺れの純粋処理。#25、全体検索は別途正規契約で実装。 |
| roster-view.ts | 部分 | filterRosterView/rosterGroupCounts/nextYearGradePreview：旧語彙/全件メモリを前提。絞込み・表示だけ選別。#25/#30。roster-view.test.ts。 |
| schemas.ts | 修正 | eventSchema(11)・memberSchema(49)・groupSchema(59)・teamConfigSchema(67)・createTeamSchema(116)。入力検証基盤は維持。新正規値への定義更新と共有。#8/#7/#18/#25、schemas.test.ts。B項目別レビュー。 |
| turnstile.ts | そのまま | B・現行基盤扱い、適合未判定。 |
| type-guards.ts | 部分 | isGradeConfig/safeParseGradeConfig/isStringArray。safeParseTeamは旧生成型の前提。#8/#25。 |
| utils.ts | そのまま | cn/getResizedImageUrl。#4/#5、utils.test.ts。 |

### 2.6 表示・回答部品（15ファイル、src/features/）

| ファイル | 判定 | 主な契約・接続 |
|---|---|---|
| attendance-integration/product-schedule-display.ts | 修正 | 旧予定一覧・チーム予定ページが利用、新next-schedule-displayも参照。新read modelのタイトル日時/マーカー共通化。#4/#5。 |
| attendance-navigation/AnswerControl.tsx | 部分 | 旧AttendanceToggleの回答確認UI。新NextAnswerControlに統一し、既存UI良点のみ。#10。 |
| attendance-navigation/NextAnswerControl.tsx | そのまま | #54のworkspaceで実使用。確認済み回答/明示的保存/結果不明時の読戻し、別チーム表示の整合。#10。next-answer-workflow等。 |
| attendance-navigation/answer-display.ts | 部分 | normalizeAnswer、requiresExplicitSave、answerDisplayMessage。旧表示値を含むためNextと二重化しない。#10。 |
| attendance-navigation/confirmed-answer-display.ts | 部分 | projectConfirmedAnswer/confirmAnswerDisplay：旧コントロールから正規値へ寄せる橋。#10。 |
| attendance-navigation/detail-datetime.ts | そのまま | eventDateDisplay。旧詳細に使用。日付表示の共通化 #4。 |
| attendance-navigation/home-display.ts | 部分 | projectHomeEvent、splitHomeRows、homeAnswerLabel。旧ホーム取得列/参加者に依存。未回答優先等の表示は保持し正規データへ #4。 |
| attendance-navigation/list-back-link.tsx | 修正 | ListBackLink。#4で共通の戻り先へ再接続。 |
| attendance-navigation/navigation.ts | 修正 | readListState/listStateQuery/detailReturn。URLでチーム・月・フィルタ保持する純粋ロジック。#4。新ルート台帳に適応。 |
| attendance-navigation/next-answer-form.ts | そのまま | nextAnswerCommand、verifiedNextAnswer、draftFromRead。#10。新正規値の既存操作を再利用。 |
| attendance-navigation/next-pages.ts | そのまま | requestNextPage/useNextPages。供給元から次カーソルを受ける。#25/#4/#5。現在のworkspaceは渡していないだけ。 |
| attendance-navigation/next-schedule-display.ts | 修正 | projectNextHome/nextScheduleRows。旧ホーム/予定が新供給を受けた場合のみ。#4で供給元を接続、表示優先順位を共通化。 |
| attendance-navigation/ordinary-result-display.ts | 部分 | summarizeSuppliedResults/summarizeIndexedResults。旧詳細の集計カードはこの表示を使う。#30は確定済みDB集計に接続、部分取得から全体人数を推定しない。 |
| attendance-navigation/presentation.ts | そのまま | mergeDisplayRows/calendarDateKey/splitDisplayCandidates。#4/#5、描画状態・カレンダー表示補助。 |
| attendance-navigation/use-list-state.ts | 修正 | useListState。#4、URLの状態復帰を正規チーム切替・ルーティングへ統合。 |

### 2.7 DB・通常結果と純粋値の接続確認

| 内容 | #54の実装・判断 | 次の接続 |
|---|---|---|
| データ構造 | migration `20261230104855_attendance_next_workspace.sql` の業務テーブル25種（チーム・参加者・在籍、学年方針/基準、分類/グループ/期間、開催回/条件/公開/対象の履歴、回答現在値/履歴、確定記録、再回答、人数）。テーブルがあることは通常書込操作の存在ではない。B | 新たな別DBを並行で作らず、固定仕様の不足契約だけ追加・独立レビュー。#8。 |
| 作成・公開 | register_team(625行)、publish_event(675行)。通常Actions registerTeam/publishEvent の接続は確認。現状は最小の本人登録/全員対象の単発公開。#25の完全登録、#18の一般作成/編集/繰返し、#7の複合条件は別。 | 固定仕様のチームのみ登録、本人連携別、自動追従/固定対象、閲覧範囲独立に進む。#25/#14/#7/#18。 |
| 名簿・予定・回答取得 | attendance_next_roster_read(420)、schedule_read(494)、answer_read(567)。型付きアダプターは通常Action経由で使う。 | 目的別読取、検索/ページ、本人の行が別ページでも操作可能、現在/過去の供給。#4/#5/#25/#30。 |
| 回答保存と履歴 | attendance_next_answer_commit(313)、ordinaryDataBoundary＋NextAnswerControl。今のS01で通常回答・集計・読戻しを接続したことは#54の資産。 | 遅刻/早退、期限例外、再回答、履歴/訂正/取消の正規契約、未確定状態の統合受入。#7/#10/#30。既存結果を別実装で再発明しない。 |
| その他 | 将来の多条件・対象追従、年度、開催確定/訂正の純粋計画・構造は先行済み。旧docsの「通常への供給未接続」は作成時点の記録で、#54現在は限定接続済み。 | 純粋関数だけを呼ぶテストの合格で全プロダクト完成にしない。#7/#30。対象・共有・配信・履歴を一つの業務ケースIDで取り出す。 |

## 3. 共通UI資産（88ファイル、非重複分類）

ui/ の35ファイル、components直下51、attendance-next/2 を区別。Material風は意匠の変更であり、操作状態/アクセシビリティ/読戻し契約の分裂を作らない。

| 範囲（src/components/） | 数 | 判定 | 対象・理由／依存 |
|---|---:|---|---|
| ui | 25 | そのまま | accordion, alert-dialog, alert, avatar, button, checkbox, dialog, drawer, dropdown-menu, form-error, input, label, popover, progress, radio-group, scroll-area, select, separator, sheet, skeleton, sonner, switch, textarea, toggle-group, toggle。意匠・共通tokenを更新して再利用。#4/#5。キーボード・焦点・文字拡大・モバイルを回帰。 |
| ui | 10 | 修正 | badge, calendar, card, file-upload, image-upload, loading-screen, pagination-controls, status-badge, table, tabs。情報密度・状態/未確定表示・ページ境界・添付状態を正規read modelに合わせる。#4/#5/#17/#25。 |
| 直下 | 10 | そのまま | add-to-calendar, lazy-add-to-calendar, confirm-dialog, linkified-text, markdown-editor, markdown-text, offline-indicator, optimized-avatar, skeletons, theme-provider。用途別表示や表示上の確認を継承。#4/#5。 |
| 直下 | 11 | 修正 | announcement-card, attachment-list, create-event-form, create-info-form, landing-page, landing-start-dialog, location-picker, mark-event-read, mobile-create-fab, push-notification-manager, realtime-tracker。旧処理接続を除き、目的別の新保存・読戻し・配送状態に接続。地点/添付表示の有用性とバンドル負荷を確認。#4/#18/#17/#5、配送/外部連動B。 |
| 直下 | 10 | 部分 | attendance-toggle, csv-group-manager, csv-manager, invite-button, member-detail-modal, member-dialog, public-attendance-list, public-attendance-row, public-attendance-toggle, public-member-list。表示・CSVパーサ/表・編集状態を選ぶ。旧モデルの氏名+DOB照合・旧更新、公開での別回答状態は採用しない。#25/#10/#9/#14。B。 |
| 直下 | 20 | 廃止 | app-layout, app-shell, claim-member-dialog, connect-action-dialog, family-name-form, global-create-event-dialog, global-create-info-dialog, group-tree-select, ios-pwa-link-handler, leave-family-button, mark-public-event-read, member-claim-sheet-button, mobile-header, mobile-nav, qr-scanner-dialog, remove-member-button, sidebar-content, signup-prompt-banner, team-nav, unlink-button。旧シェル/導線/意味のままを正規入口としない。共通ナビ・必要に応じた共有等に統合、個々の表示部品や操作説明の参考にはできる。iOSは初版外。#4/#9/#14/#25。B。 |
| attendance-next | 2 | 修正 | roster-page, roster-connected-view。表示済み範囲/未確定状態/次頁/年度比較に有用。正規全体検索、編集、参加者詳細と書込結果を接続する。#25/#30。 |

**要点**：既存の個別ダイアログをそのまま新ルートへ移すと旧処理へ戻る。正規UIは、既存NextAnswerControl・日付表示・共通入力の組合せを保持しつつ、create/publish/edit/CSV/設定を「一操作→正規サービス→確定結果→全入口から再表示」まで縦方向に実装する。

## 4. 判定集計と「新規」実装が不可欠な契約

| 対象 | そのまま | 修正 | 部分 | 廃止 | 分母 |
|---|---:|---:|---:|---:|---:|
| 業務・Action（上記2.1～2.6） | 20 | 22 | 28 | 13 | 83 |
| 共通UI | 35 | 23 | 10 | 20 | 88 |
| 合計 | 55 | 45 | 38 | 33 | 171 |

**83/171は「実装済み」等の完成率ではない。** そのまま55/171も動作保証ではない。基盤を除く業務は必ず新通常フローで検証する。新規は次の10業務契約（ファイル数ではない）。#54にすでに存在する業務テーブルや値型、既存部品があるものは「それらを捨てて一から作る」の意味ではない。

| 新規の正規機能/接続 | 再利用する核 | Issue・他担当への依存・受入単位 |
|---|---|---|
| N1 共通のチーム一覧/名前だけの作成/遷移状態 | registerTeam/loadWorkspace、navigation.ts、チーム保存先 | #25/#4/#8。2チーム、全入口、再読・再訪を通す。本人連携のBは#14。 |
| N2 名簿更新/追加/安定ID/適用日/全体検索/CSV | roster-intake、roster-display、next-pages、CSVの入力出力部品 | #25/#7/#30。300人・51番目、同姓差分、無変更0書込、結果不明、本人が51番目でも回答。 |
| N3 個別参加者連携・共同管理・招待・終了 | 家族側UIの価値、Draft #40/#50のシナリオ | #14/#8/#9、B。成人本人・兄弟・承諾/拒否/撤回→期限/表示/履歴。一家族単位を正本にしない。 |
| N4 閲覧と回答の独立、複合条件・未来対象追従/締切例外 | occurrence-publication、event-persistence-values、#54の対象/履歴構造 | #7/#8/#25/#14。固定・追従、次年度先行、未選択/不明/0、開始時確定を普通の予定UIから確認。B。 |
| N5 予定の下書き・複数回・変更・中止 | #54 publishEvent、日付・テンプレート入力、Draft #41/#47 | #18/#7/#17。リストと詳細、再訪、対象計画と配送の状態整合。 |
| N6 単発回答/加入前履歴の専用契約 | #54回答確定読戻し、Draft #40/#50の業務シナリオ | #9/#10/#14/#7、B。継続的関係と混同せず通常UIと同じ回答結果。 |
| N7 お知らせ/通知先・配送成否/再試行・未回答連絡 | 旧配送のアダプターだけ、Draft #40/#50 | #17/#18/#9/#4、B。合成配送結果で公開/完了/失敗/未確認を区別。 |
| N8 年度の適用・確定履歴の参照と正式訂正/統計 | grade/roster計算、event-persistence-values / event-row-values / record構造 | #30/#7/#10。現在学年で過去を書換えず、開始前/後分母、未回答と実参加の区別、訂正前後/理由を確認。 |
| N9 画面用途別read model・ページ/購読の局所反映 | ordinaryDataBoundary、PostgresSource、row-adapter、#54のreadback UI | #4/#5/#8。チーム/名簿/予定/回答間の正規主キー、全体再取得なし、不明は状態維持、初期表示50件以下。 |
| N10 正式合成E2E・性能/独立レビュー | #54のworkspace Action+UI+DB再起動証跡、Draft #51性能ハーネス | #3/#37。23ケースを共通fixtureで通し、製品から保存・再読。正式受入≠部品単体合格。B。 |

## 5. GitHub Draft 14本（#38–51）の差分と選別方針

GitHub compare APIで固定mainと各headを照合。比較は三点差分（共通祖先以降のhead変更ファイル）であって、両treeのファイル完全差分ではない。共通祖先は **全14本とも efdeff88**、現在mainの23コミット・133変更ファイルが別に進んでいる。Draft同士を足した変更数や完成率は無意味。差分ファイルの集合の重複は競合可能性（内容が必ず競合する、または必ず未実装という判定ではない）。headのファイル名・試験の追加候補・PR題名を根拠に再利用選別を行う。未マージDraftの試験はこの調査では再実行・コード全行確認していない。保護Bの差分は別レビュー。

| PR／head | mainと共通祖先からheadの変更数／main側133との重複 | 再利用する具体資産 | 製品に持ち込まない／統合時の注意 |
|---|---:|---|---|
| [#38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38) 5f78c74 | 9／0 | docs/attendance-web-final固定仕様・受入ケース | 文書のみ。実装完了の判定に使わない。必要なら最新参照と照合。 |
| [#39](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/39) af60e82 | 9／0 | src/lib/attendance-web/contracts.ts、synthetic-model.ts/.test、TeamStaffEditor.tsx の語彙・設定項目形・ケース。#8 | 現mainのdata-port.ts/普通PostgresSourceと別のDB契約・合成fixtureを本番正本へしない。B。 |
| [#40](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/40) 317daf7 | 13／0 | attendance-preview/family/model.ts/.test、FamilyPreview.tsx、s01-links.ts：共有終了等の状態・文言/#14/#9/#17の受入候補 | 通常の参加者連携と確認済み配送成否に結合し直す。合成ファミリー/配送データ移植なし。B。 |
| [#41](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/41) b33afa1 | 14／0 | attendance-preview/events/model.ts/.test、occurrence-editor.tsx、answer-row.tsx：対象行UI/編集/回答シナリオ。#7/#18/#10 | #54にある回答・値・読戻しは正規を使用。previewの対象計算を第二正本にしない。 |
| [#42](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/42) 6bc2970 | 16／0 | attendance-roster/csv.ts, grade.ts, model.ts, history.ts, roster.test.ts, roster-workspace.tsx, history-workspace.tsx。#25/#30の最重要未接続UI/知識を選別 | 純粋CSV/年度等を同姓と基準年で比較、新mainのroster-intake/event-record契約に融合。合成fixtureや画面内ストアは正本にしない。 |
| [#43](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/43) 35cbcf1 | 40／12 | 共通国内UI/一覧・詳細、context-create-actions.tsx、navigation smoke、既存画面の情報削減。#4 | app/page・events/page/client・detail・dashboard-events・navigation等mainと12ファイル重複。現mainの正規回答・リスト復帰を上書きしない。 |
| [#44](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/44) b957a60 | 37／10 | scripts/perf/measure-baseline.mjs, fixtures.mjs, assets.mjs, smoke.mjs, lazy-location-picker, lazy-read-stats：#3/#5の計測と遅延分割候補 | CI/package/globals/layout/詳細等10ファイル重複。最新の#54含むbuild/CIと比較し、測定環境だけの軽量化や生成資産を手動コピーしない。 |
| [#45](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/45) 982371a | 131／21 | 6領域と固定仕様の合成統合基点、scripts/attendance-preview/integration のケース | 丸ごとマージしない。mainの23コミットに対し25コミット別分岐。領域PRを重複実装・重複cherry-pickしない。#46〜51の比較元として記録。 |
| [#46](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/46) 83a652b | 138／21 | workspace-model/store.test、check-reopen.mjs、reopen-fixture.ts、合成永続化文書（#45との差分7ファイル） | workspace-file.ts等を別の製品永続化にしない。再訪テストの考えを既存Postgres再起動試験へ移す。 |
| [#47](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/47) 4562a2a | 136／21 | preview/events/persisted.test.ts・dates.ts・persisted.ts、PERSISTENCE.md（#45との差分9ファイル）：公開・保存・再読のケース | 合成共有storeで「通常製品」扱いにしない。#54の読み書きの継承と未対応入力/試験だけ移す。 |
| [#48](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/48) fb476e6 | 139／21 | attendance-roster/persisted.ts/.test, persisted-history.ts, persisted-history-workspace.tsx：年度・在籍・確定履歴の連結シナリオ | 既存mainの名簿Readと通常登録Action、確定記録構造に繋ぐ。合成storeの更新自体は持ち込まない。 |
| [#49](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/49) 2b42215 | 156／21 | attendance-workspace/Workspace.tsx、routes.ts/.test、workspace.module.css、scripts/attendance-preview/integration/smoke.cjs：一元ナビのUI骨格、戻り導線、画面全体試験候補 | mainの別物を更新する二つ目のWorkspaceを製品として追加しない。通常ルート台帳と#54のAction、正規read/write状態をつなぐ。 |
| [#50](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/50) 6414452 | 130／21 | PersistedFamilyScreen.tsx, persisted-family.ts/.test、preview/family/persisted-browser-smoke.cjs：関係・共有・通知の操作連鎖 | #45とも分岐（共通祖先a510248、+5/-2）。#49に全差分が入っていると仮定しない。合成家族storeを製品データにしない。B。 |
| [#51](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/51) 950d007 | 163／21 | scripts/perf/workspace-browser.mjs, workspace-cohort.ts, workspace-fixtures.ts, workspace-measure.ts, verify-workspace.mjs, public-offline-smoke.mjs、attendance-workspace-performance.md：#37合成全体＋実測候補 | #45基点の+1コミットで他の複合変更を多く含む。CI全体・設定は現mainと照合。fixture作成/読戻し検証環境は製品ルートに置かない。測定成功は新mainで再計測する。 |

推奨手順：① #38から受入ID固定。② #54の実接続・実測の成果を先に現在mainのビジネス契約に列挙。③ 欠落した業務N1〜10ごとにDraftからパスと小さな差分を選別、固定headを根拠にレビュー。④ 候補の純粋テストを正規Actionと同一の入力/結果に照合、相違は仕様に戻す。⑤ 製品から保存と独立読戻しを通した後に旧通常ルートとの競合を解消する（旧データ/本番変更ではない）。全Draftを積層することも全削除することもない。

## 6. 既存検証の再利用と正式受入ゲート

- mainにある46テストファイル中、attendance-next/製品/統合の主要試験は `src/app/attendance-next/workspace.test.tsx`、`scripts/attendance-local/workspace.test.ts`、`s01-ui.test.tsx`、`reads.test.ts`、`answers.test.ts`、`src/features/attendance-integration/ordinary-s01.test.tsx`。現在のworkspace.test.tsxには、10名登録・本人確認の再設定・上限・保存不確実→再読・人数の確認・切替中の遅い結果を混ぜない等のテスト名がある。公式受入の全ケースではない。
- #54の重要な差：通常Actionと普通Postgres供給を通すテスト（workspace.test.ts:156以降）、通常予定公開・回答変更・再起動読戻しの合成証跡（同:79以降）。以前の `docs/verification/attendance-local-postgres-s01.md` には別基点の隔離試験時の記録があり、現在の製品Action接続の有無と混同しない。新コードを置き換える前にそれらを保全し通常UIで再確認する。
- `next-answer-workflow.test.tsx`, `ordinary-data-boundary.test.ts`, `postgres-row-adapter.test.ts`：入力、確定保存と読戻し、応答不明、ページ境界、別チームの結果混入防止等の既存普通業務テストを、変更後に再利用・拡張する。
- `event-persistence-values.test.ts`、`event-record-values.test.ts`、`event-row-values.test.ts`、`occurrence-publication.test.ts`、`occurrence-scenarios.test.ts`、`roster-intake.test.ts` は未接続の純粋業務計画/値を検証済みと報告されたもの。実製品の普通Action/実際の読戻しを別途対象にすることが前提。現在の純粋値とDBの処理を同入力・同結果で合わせ、別の仕様に育てない。
- #3/#5：現在の scripts/perf/run-local.mjs、web-ci.yml、既存answer-control smokeは製品に影響しない合成基盤。Draft #44/#51のfixtureとハーネスを選択的に追加する。既存テストの通過数が多いことを成果にせず、PC/スマホの**目的操作完了**、画面遷移・ページ戻り、初回50件、保留/再読、全体再取得0、実測時間・JS・PWAサイズを固定仕様04/06に照らす。
- 正規導線の全入口を同一ケースとしてUIからクリック→同一チーム・同一開催回・同一参加者の正規IDを付した結果→別入口から再表示。ルートリンク・保存先・read model・失敗時状態・画面キャプチャを結果に含める。検証時は合成環境。保護Bの要件は別独立レビューが完了して初めて製品受入判定できる。
- 固定仕様23業務の分母を不変にする。各Issue、PR、合成試験、独立レビュー、正式受入、配備を別列で持ち、欠落した業務フローの単位にだけ追加実装を割り当てる。新規10契約は担当境界であり、23業務の分母に加算しない。

### 最重要の親判断

1. **「新規UI」×「合成実装」×「#54正規保存」の三つ目の正本を作らない。** 先に#8で現在のdata-portを拡張する。#39旧Draftのcontracts/storeや既存旧DB型を別トランザクションにしない。
2. **通常の主要処理から、純粋計画とDB業務結果を区別。** 未来追従・開始確定・訂正は型・テーブル・純粋計画がすでにある。正規Action/画面・既存履歴/集計との接続が不足。純粋実装の再発明は時間の浪費。
3. **14 Draftは全て現mainより前の別基点。** #45以降は現mainの変更ファイルと21ファイル重複。一括マージを「統合」とせず、#54の通常Actionと読戻しを保持する。新しい通常業務の差分＋合成テストのみ採択。
4. **旧入口と旧保存を別々に直さない。** 例：CSVや編集、班同期の部分移植では旧モデルの意味が残り、新画面に見えて再訪時に別結果になる。最短の完成単位は N1→N2→N3 と N4→N5 のような業務縦スライス。
5. **本担当は保護・アクセス提供・本番・実データの妥当性を未判定としている。** 次の独立レビュー・別承認まで変更・操作せず、正規の業務仕様と通常製品UIを完成させる計画のみ。

参照: [固定main](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/a10b833d7775cfa631035349197c400fefbaabae) ／ [固定仕様](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final) ／ [#54](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/54)
