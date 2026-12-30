# I｜旧画面・通常業務・依存関係の退役設計

**結論：旧画面を一斉に消す前に、入口と保存先を業務ごとに一組ずつ切り替える。** サイドバーのリンクだけを変更しても、スマホの作成ボタン、初回画面、通知やQR、古いPWAから旧フォームが開く。逆に「dialog」という名前を一括削除すると、新しい回答画面で使う確認まで壊れる。ゴールは正規Webが一つであり、旧UIの並行運用ではない。

基準：main `a10b833d7775cfa631035349197c400fefbaabae`。業務仕様はDraft #38 `5f78c7404febadc6797a0c5b253930028179e3ea`（製品・技術・UI・工程/受入）。#54の限定縦スライスはmain、本体の正式受入は0/23。資料Aは業務、Bは画面ID、Cは実装資産171件の価値、Dは正規データ契約、Eは期待する利用者差、Fは性能基準、Gは例外状態を定義する。**本書は「誰が今それを呼ぶか」「どの証拠をもって外せるか」の台帳**で、Cの「そのまま使える」は「現在参照中」ではない。旧データ移行・旧互換なし、iOS・内部運用は初版外。DB/本番/既存の保護の変更は対象外。実接続・送信・実装・試験・削除は行っていない。

## 1. 退役の判定と調査方法

|記号|判定・終了条件|
|---|---|
|U：入口を外す|正規Webの通常ナビ・直URL・外部発行物から旧画面を開けない。未提供の機能は未提供と示し旧画面へフォールバックしない。単に非表示にしただけでは不合格。|
|W：旧通常業務を切る|正規の利用者操作が、同じチーム/参加者/開催回の正規サービスに一度だけ渡り、確定結果を別の入口・再訪でも読める。局所表示の更新だけ、新旧への二重書込、旧DBへの初期仮保存は不可。|
|D：ファイルを消せる|U/W＋静的import・動的import・規約ルート・URL組立・生成物・テスト・非Web利用者の照合が完了し、新責任者・合格証跡・未対象の境界が明記された場合のみ。Gitの履歴は残す。|
|K：保存／別管轄|共通部品、#54の正規契約、法務・運用基盤、Web外の呼出元。旧画面の復活には使わない。旧物理テーブル／過去行／本番設定の削除は別承認で、本計画の完了条件ではない。|

**範囲と限界（独立再集計）**：`src` のTS/TSX/JS/JSX/CSS 332ファイル（試験含む）から、相対・`@/`のimport/export-from・副作用import・文字列dynamic import/requireを解決。Nextのpage/layout/route/manifest/metadata/error/loading等と規約ファイル計64を起点に、文書/テストを起点にせず到達を追った。通常Web・外部発行URLは別にリテラル、テンプレート文字列、location/push/replace/redirect、URL下位パス、生成物を確認。**「332/64」は検査対象であって画面数/合格数ではない。** ブラウザ履歴・印刷済みQR・外部で任意に組んだURL・実配信PWAのキャッシュ世代は、ソースだけでは否定できない。旧利用者がいないことと、静的な旧URL発行処理が残ることは矛盾しない。

## 2. 旧画面・入口を何へ置き換えるか（29/29 page定義）

行内に列挙したURLは**対応元**。右のIDはBと同一の製品上の行き先であり、URLを必ず改名する指示ではない。既存URLが適切なら中身を正規画面へ置換する。新規リンクに旧IDを流用しない。段階P0〜P4は§8。

|旧対象（件）|現在の参照元／残りやすい入口|新置換先・退役条件|影響、必須確認／段階|
|---|---|---|---|
|`/`, `/attendance-next` (2)|`app/layout.tsx`→AppLayout→AppShellがサイドバー/下部ナビ/FABを共有。現Home中央リンク `app/page.tsx:34` だけでは全体は切替わらない。|公開入口PUB02と日常H01、E01/E02/E04/M02/START02。一時スライスの正規データ境界・読戻し・テストは保持。その画面を永久の「新しい画面はこちら」にしない。|Home、直URL、再訪、選んだチームの一致。作成者本人の先行結果を壊さず、他人/他チームの受入完了を装わない。P1〜3|
|`/teams/create`, `/onboarding` (2)|PCサイドバー176行→teams/create/page:18 と onboarding/page:6 は同じCreateTeamWizard。wizard:34旧createTeam、41旧dashboard。スマホのメニューもSidebarContentを組込む。LP開始・初回選択・ログイン復帰も別入口。|START01/START02。一つの名前フォーム→チームのみ確定→希望時に名簿M02/M04。#54 registerTeamの名簿/本人選択必須をそのまま移植しない。|PC/スマホ/初回/直URLから同じ保存、取消は元画面、再訪で同じチーム。旧wizard呼出/旧保存0。P1の先行ゲート|
|`/events`, `/events/[id]` (2)|下部ナビ、チーム予定、Home、通知、ダッシュボード、旧編集dialog、直接リンク。旧イベント一覧とチーム予定は別に読取。|E01（週/月/一覧・チーム条件）、E02/E03/E04/E05/E06。旧編集・旧回答を正規の開催回と希望回答/実績の区別へ。|一覧→詳細→更新/取消→元の日付、選択チーム、本人/家族、読戻し。変更時は旧IDの似た新予定に着地させない。P1〜3|
|`/information`, `/information/[id]` (2)|PC・モバイル、Homeカード、通知クリック、メール、リアルタイム通知、旧編集/既読表示。|N01/N02/N03・D01。公開結果と配送結果を別に確認。|絞込/ページ復帰、公開済・配送未確認等、外部リンクの着地と未存在を検証。P2〜3|
|`/teams/[id]`, 同 `/dashboard`, `/schedule`, `/members`, `/stats`, `/settings` (6)|チームナビ5行き先、サイドバー147、作成成功、深いリンク。親page:5は無条件でdashboardへ。チームlayoutもpageの外に存在。|ダッシュボード統合→H01/M01。予定→チーム絞込E01、名簿→M02–M06、集計→T01、チーム設定→C01。必要な新文脈を契約化できたときのみ同じ意味のURLを採用。|A→Bで件数/選択/戻りが混ざらない。グループ、年度、過去確定の意味を維持。親redirectとlayoutを同時確認。P1〜3|
|`/settings` (1)|共通ナビ、旧account/familyタブ、カレンダー購読URLを発行。|I01＋F01/F02。本人設定と参加者ごとの共有を分ける。|旧家族一括操作への入口0。外部カレンダー購読は別サービス契約につき、UIの整理だけで消さない。P2|
|`/invite/family/[token]`, `/invite/member/[token]`, `/onboarding/link-from-public` (3)|画面/コピー/メーラー/招待PDF/印刷QR、LP、単発回答後のバナー。|F03またはSTART01で新しく成立する連携。旧家庭一括/単発回答後の自動恒久共有は廃止。P6はF04の仕様に従う。|新発行物のみ有効な正規の文脈へ。旧意味・期限切れ・利用済みは説明と適切な次の行動、成功扱いしない。P2〜3|
|`/public/events/auth`, `/public/events/view` (2)|催促メールと予定メール、公開layoutのSignupPromptBanner。|PUB01、1開催回×1参加者の単発回答。旧一覧・表示中の全参加者・加入への自動移動を継承しない。|受領→対象/期限表示→回答→結果再確認。SNS/メール/QRの外部実送は不要。P2〜3|
|`/login`, `/reset-password` (2)|LP、招待からの復帰、直接アクセス。|AUTH01/02を保持し、製品側の完了先・取消先を新しい起点へ。既存の保護は独立レビュー。|開始元のチーム・意図を戻す/戻れない時は明示。機構変更の承認を意味しない。P1〜3|
|`/about`, `/help`, `/privacy`, `/terms`, `/offline` (5)|LP/アプリナビ/ヘルプ、sitemap、PWA、静的サイトは別配布物。|PUB02/03/04、SYS01。ヘルプは新手順、法的本文は維持。|公開/未ログイン、404、オフラインと再接続後、更新成功を仮定せず確認。P1〜3|
|`/super-admin`, `/sentry-example-page` (2)|内部運用・サンプル。一般業務の受入ではない。|OPS01として隔離／維持判断は別管轄。一般ナビに足さない。|通常Webの切替を理由に設定・保護・運用ルートそのものを削除しない。K|
 
## 3. 旧モーダルと通常フォーム（名前ベース17/17＋名前に出ない入口）

|対象/参照元|新置換先・切断する点|影響と確認／段階|
|---|---|---|
|`global-create-event-dialog`・`global-create-info-dialog` ← `sidebar-content:15–16,94–95` (2)|E04、N03の単一作成。両dialogの `fetchTeamResources` を止め、必要チームのフォームにだけ読取。|スマホFABはこのdialogでなく旧form自体を直接importする。両方を切らないと旧保存が残る。P1/P2|
|`app/events/[id]/edit-event-dialog` と `information/[id]/edit-announcement-dialog` ← 各詳細page (2)|E05/E06とN03。編集・開催実績・訂正を別目的に。|変更後は正規詳細の同一開催回・お知らせへ。古いURLの再検証だけで成功とはしない。P2|
|`member-dialog`, `member-detail-modal`, `group-dialog`, `invitation-manager-dialog` (4)|メンバー一覧、グループ管理、情報既読統計の人物詳細、旧別TeamUserListから参照。M02–M05、F02/F03へ。QR/PDF発行を新契約へ。|旧member-dialog:6 は `app/teams/[id]/members/actions`。別ディレクトリの同名系Actionsだけを削っても残る。複数所属・有効日、51人目、同姓を照合。P1〜2|
|`role-dialog`, `archive-members-dialog` (2)|前者は固定mainで外からのimport未発見、後者はsettings/general-settings:24から到達。製品の担当/在籍状態はC01/M03/M06へ。|孤立候補と稼働中を区別。過去の履歴を壊さない。担当の適合はEの独立レビュー、既存保護の変更なし。P2/4|
|`claim-member-dialog`, `connect-action-dialog`, `qr-scanner-dialog`, `landing-start-dialog` (4)|旧settings/family、Home、onboarding/join、LP。START01、F03、PUB01を異なる利用目的として一本ずつ定義。|QRを開いたことを連携成功としない。受取対象、完了、取消、再訪を照合。P2〜3|
|`confirm-dialog`, `ui/dialog`, `ui/alert-dialog` (3)|K共通プリミティブ。confirmは `app/layout.tsx:4` と `attendance-next/workspace.tsx:9` からも参照。dialogはログイン等27箇所で直接import。|役割の異なる業務モーダルだけを外す。確認・フォーカス復帰・Esc/戻る・キーボード・読上げを維持。P1〜4|

**ファイル名に現れない埋め込み**：`mobile-create-fab.tsx:11–16,40`、`onboarding/create-team-wizard.tsx`、`csv-manager` / `csv-group-manager`、`settings/family-tab` / `account-tab`、`teams/[id]/settings/template-tab`、`invite-button`、`location-picker`、予定詳細の出欠集計・選択、`landing-page`、`public/layout`。17件の消込だけでは完了でない。Bの画面状態単位で列挙し、フォームのsubmit、キャンセル、確定後にどのread modelを使ったかを別記する。

## 4. 通常業務・データ取得・HTTP（20/20 route.ts、旧DBには触らない）

|廃止・整理対象|静的な呼出元／同時に切る箇所|新置換先・廃止の前提|失敗影響と検証／段階|
|---|---|---|---|
|旧シェル `app-layout→getLayoutData→app-shell`|`lib/fetchers.ts:24,85,124`、Home/dashboard、旧お知らせコンテナ。予定page自身にも直接取得 `app/events/page.tsx:69,83,97`。|正規shellに最小現在チーム・必要件数、画面ごとH01/E01/N01の目的別projection。#54の境界を使い同じ結果を再利用。|旧fetchers単体を消しても直接取得は残る。子page・layout・client・再訪/切替も調べ、Fの初期取得数/通常保存の全画面取得0。P1〜3|
|チーム登録・名簿・グループの重複Actions|`src/actions/team-actions` と `src/app/teams/actions`、`src/actions/member-actions,group-actions` と `src/app/teams/[id]/members/actions`。CreateTeamWizard、member-dialog、members-groups-client。|#25/#8/#7：一つのチーム作成、個人/在籍/複数所属をそれぞれ保存。#30の履歴は同じ正規IDに沿う。|旧自動グループ/旧名簿への二重書込、表示数だけの反映を許さない。空チームから開始→再訪→別入口で追加/編集。P1|
|予定作成・更新、回答/実績・読取り|`create-event-form:4`→`actions/event-actions`、`app/events/actions`、`attendance-toggle:3`→`family-actions`、公開用の別toggle、`attendance-service` と `read-status-service`。|#18/#7/#10/#30：新公開・回答・読戻しに統一。希望回答と当日実績/訂正、閲覧と回答対象を分離。`attendance-next/actions.ts:55–97` とC/Dの正規値・個別試験は保持。|一覧/詳細/本人/代理/単発で同じ確定結果。保存結果不明は再送せず読み直し、過去の確定結果は保持。P1〜3|
|お知らせ・催促・メール/Pushの旧結合|`create-info-form:4`、`announcement-service`、`event-service`、`actions/event-actions:381,445`、`realtime-tracker:55`。|#17/#4で公開・既読・配信対象・配送結果を別責務に。輸送部だけを必要時再利用。実送しない。|古い保存先を消してもメールやPushに旧URLが残る。リンク生成→合成受信→クリック→同じ本文/指定回答まで。P2〜3|
|家族・単発・公開フォームの旧更新|`family-actions`、`public-actions`、旧家族タブ/設定、publicの別一覧。|#14/#9/#10、参加者単位の関係と1回限り回答を分離。旧履歴/招待を新しい関係へ変換しない。既存基盤は維持。|単発の完了で継続共有や別の個人が追加されない。既存保護の適合は担当を分ける。P2〜3|
|HTTP通常業務16本：予定5（一覧、詳細、attendance/read/remind）、お知らせ3（一覧、詳細、read）、チーム5（一覧、詳細、users/archive/transfer）、family・files・calendar各1|NextのURLルート＝import不要。`server/{event,announcement,team,attendance,family,read-status}-service` はWeb Actionsとrouteが共有するものあり。現Web設定 `app/settings/account-tab:133,321` にはカレンダー購読URL。|正規Webの通常業務はDの一つの契約へ置換。filesは添付、calendarは外部購読なので保存画面だけからは廃止判断しない。**Swift内に16本すべてに対応するURL文字列/連結が残る**（静的参照であって稼働確認ではない）。|新Webで旧書込0を先に確認。旧HTTP・サーバー物理削除は、残る外部用途の担当が廃止影響を確認するまで別件HOLD。iOSを今回対応・改修・継続互換させる意味ではない。P2〜4/K|
|上記以外の4本：`auth/callback`、`.well-known/apple-app-site-association`、`api/account/delete`、`api/sentry-example-api`|URLで呼ばれる基盤・本人の重要操作・iOS関連・内部診断。一般ナビ消去に連動しない。|今回の一般業務API廃止リストから除外。既存の保護・運用・法的対応は保持し、必要な変更は別レビュー/承認。|4本の列挙は機構の調査や試験ではない。一般ナビから到達しないことだけをUで判定。K|

**非Web依存の証拠**（`ios/attendance/attendance/`、URLの存在のみ確認）：`Features/Events/EventFormView.swift:211,219,267`、`EventDetailView.swift:72,93,178`、`Core/ReadStatusView.swift:30,35`、`Features/Admin/AnnouncementFormView.swift:94`、`Features/Onboarding/CreateTeamView.swift:27`、`Features/Admin/Settings/TeamSettingsView.swift:82,117,180,208,453`（基底＋下位パス）、`Features/Family/FamilyView.swift:47`、`Features/Settings/SettingsView.swift:36`。ソースにある＝利用者がいる、物理削除禁止が恒久、とは判定しない。利用者なしという製品前提と、別配布物のソースに破損が生じ得ることを別欄にする。

## 5. 外からの入口・生成物（発行→表示→結果、閉鎖時も成功偽装なし）

|搬送経路|発行元→受取元（固定main）|切替・照合／責任|
|---|---|---|
|PWA起動/復帰|`app/layout.tsx:15` は `/manifest.json` 指定、`public/manifest.json:4` と `app/manifest.ts:8–9` の開始はどちらも `/`。Next-PWA `next.config.ts:5–15` と追跡済 `public/sw.js`, `swe-worker-*`, `workbox-*`,各map。|配布manifestの正本を一つ決め、実際に生成されたものを確認。Fの固定コピー内のprecache 288 URLは現行配布実測ではない。旧世代→更新→再開、オフライン→再接続、古いUIの再表示なしを合成で確認。不明保存を自動送信しない。P1/3|
|Push・ブラウザ内通知|`server/event-service:62`, `announcement-service:37,101`, `actions/event-actions:381`, `app/api/events/[id]/remind/route:105`→`public/sw-logic.js:15,28–43`。別に `realtime-tracker:55` もpushする。|初回起動/既存タブの再表示の双方から正規E02/N02または明示的な利用不能。ホームへの暗黙の成功・別チームの予定への転送は不可。P2/3|
|メール/コピー/外部カレンダー|`server/event-service:99`、`actions/event-actions:445`→`/public/events/auth`、`announcement-service:54`→お知らせ。設定画面はカレンダーURLをコピー。|発行する文面/リンクと実際のPUB01/N02を合成アドレスで比較。カレンダーの購読と単一予定の「カレンダーに追加」は別。外部送信/購読操作はしない。P2/3|
|QR/紙・共有・メーラー|`invite-button:24,27`, `connect-action-dialog:89,123,126`、`invitation-manager-dialog:115,127,138,195,288`→family/memberのURL、`pdf-generator:42,65–66,120`。受け側に `qr-scanner-dialog` とconnect側の別解析。|発行、コピー、QR描画、読み取り、PDFに埋まった行き先まで同じ合成IDで結ぶ。旧形式は再発行案内/利用不能、単発と継続を混同しない。機器を操作しなくてもPDFリンク先の契約照合は可能。P2/3|
|ヘルプ・LP・静的マニュアル|`app/help/page.tsx:69` は存在しない `/profile`。旧タブ名と手順。別配布 `public_site/manual.html:22,45–58`、`index.html:25,42,74` の仮ログインURL/旧QR説明。 `public_site/{index,manual,privacy,terms}.html`→独自style。|新UIのラベル・画面名・開始から完了まで例示。公開しない旧マニュアルは発行物から明示除外。ホスト/本番配布有無は未確認。法的本文維持。アプリ本体のみ直した状態を完了としない。P2/3|
|直URL・リロード・履歴・エラー・索引|`Link`/router、team layout/indexのredirect、revalidatePath、`app/{sitemap,robots}.ts`、404/loading/error/offline。旧文脈はブラウザ履歴、ブックマークにもある。|同じ**機能かつ正規対象**なら正規URLで開き、意味が違うID・終了済み・不存在なら「このリンクは使えません」等から適切な通常入口を示す。全てをHomeへ302にしない。旧別名URLの恒久維持・旧DB検索は不要。P1〜3|
|リポジトリの静的複製・過去証跡|`docs/generated/` と `ai_context_output/{split,unified}` は旧画面・旧Actionsの文字列を含む。 `docs/verification`、`docs/db-review`、Draft固定仕様・旧Issueアーカイブは根拠であり実行入口ではない。|実行物のゼロ判定に混ぜないが、Codexが古いコード片を正本と誤解しないよう生成元・対象SHA・歴史資料ラベルを付ける計画。現行手順の人間向け文書は別。既存証跡の削除や、DBを読むdocs生成コマンドの実行は不要。P0/4|

## 6. 孤立コンポーネント、CSS、dynamic importは別の台帳にする

### 6.1 TSX：実行起点から静的に届かない候補 **9ファイル**

|区分|対象|実際の参照差／扱い|
|---|---|---|
|業務画面の過去候補4|`app/_components/events-list-container.tsx`、`app/events/event-detail-view.tsx`、`app/teams/[id]/members/role-dialog.tsx`、同 `team-user-list.tsx`|いずれも他の製品モジュールからの通常importを確認できず。旧詳細ページは別の `app/events/[id]/page.tsx`、現予定一覧も自身で取得する。名称から「現在の詳細/一覧だ」と判断しない。|
|独立部品4|`components/markdown-editor.tsx`、`markdown-text.tsx`、`public-member-list.tsx`、`theme-provider.tsx`|製品からも今回の明示importテストからも参照を確認できず。Cで部品の価値が残る場合も「製品で使用中」ではない。正式に採用する画面/試験を決めなければD候補。|
|孤立した木の子1|`components/ui/drawer.tsx`|`app/events/event-detail-view.tsx:18` からは参照あり。その親が上記の孤立候補。単純な「import件数＞0」では過大評価。新Materialの詳細パネルに採用する場合は正規入口と操作条件を試験してKへ。|

**誤削除防止**：上記9件は「孤立の候補」で、パッケージの自動登録、将来Draft、文字列での外部利用を含めた不存在の証明ではない。一方、以下は名前検索だけでは見落とす**到達中の動的参照5辺**：Home `dashboard-events-client:10→attendance-toggle`、予定詳細 `attendance-list:24→attendance-stats`、予定一覧 `events-client:6→ui/calendar`、チーム集計 `lazy-charts:9→charts-client`、`lazy-add-to-calendar:8→add-to-calendar`。このほかQRスキャン・QR生成・CSV・PDFはパッケージのdynamic importで入る。試験の旧toggle参照は「製品の正規入口」ではないが、機械的に消さず、旧仕様の特性記録か新契約の回帰試験かを分ける。

### 6.2 スタイル・資産：共通と旧画面専用の境界

|対象|固定mainの参照元・影響|置換/検証と退役段階|
|---|---|---|
|`src/app/globals.css` とTailwind|`app/layout.tsx:2`、`components.json:8` が参照。`:root` の色・書体・半径、フォーム文字16px、Radix重なり、全画面横スクロールなどが全UIに効く。`tailwind.config.ts:6–10` の走査に `src/features/**` がない。|既存UIを消す前に、新しい意味別色・文字・余白・焦点の名前を共通化。開発画面ではなく**生成CSS**で新回答の選択状態、200%拡大・狭幅、ダイアログ/ポップオーバー、SYS/認証/法務の表示まで検証。Fの検証と共有。P1〜4|
|独自旧クラス|`font-display` は5ファイル、`shadow-soft` 37、`bg-primary-light` 6、`no-scrollbar` 2（固定srcの非CSSファイル数、出現回数ではない）。`bg-primary-light` は旧ナビだけでなく `NextAnswerControl.tsx` にもある。`shadow-soft` は法務・エラー・オフライン等、`font-display` はloading/not-foundにも及ぶ。|ファイルを丸ごと消さず、意味別の置換先に移れたクラスのみ参照0で廃止。横スクロールを見えなくして不具合を隠さず、実際に最後のボタンへ到達できることを確認。P2〜4|
|地図のCSS・JS|`location-picker.tsx:4–5` はMapLibre本体と `maplibre-gl/dist/maplibre-gl.css` を静的にimport。旧フォームだけでなく正規候補の地点ピッカー、旧詳細、設定テンプレートからも利用。|地図を機能別に遅延させる候補。「Homeから依存が消えた」≠「地図CSS全削除が可能」。表示/編集で必要な時だけJS/CSSが来ること、他画面で旧地図依存が来ないことをbuild区間と操作の双方で計測。P2〜4|
|PDF用フォント・公共静的資産|`public/fonts/NotoSansJP-Bold.ttf`＝5,445,700 bytes、`lib/pdf-generator.ts:32–42` の動的パスからfetch。`public_site/style.css` はアプリ外HTML、同script.jsは0 byte。manifestのアイコンやWorkbox生成物はTSX import 0でも配布物。|PDFを正式採用するなら招待出力時だけ利用し日本語を確認。PWAプリキャッシュへ混ぜない。別配布物は提供元・配布先の記録で判断し、アプリCSSと同時削除しない。P2〜4|

### 6.3 package.json **製品依存54個** の行き先（直接依存の分類、ロック内全依存・開発依存の分母ではない）

|分類（件）|対象と参照|廃止条件|
|---|---|---|
|基盤保持/別管轄 (11)|`next`, `react`, `react-dom`, `babel-plugin-react-compiler`, `@ducanh2912/next-pwa`, `@next/third-parties`, `@sentry/nextjs`, `@supabase/ssr`, `@supabase/supabase-js`, `@t3-oss/env-nextjs`, `@marsidev/react-turnstile`。ReactDOMはフレームワーク、Compilerは `next.config.ts` の設定経由。|直接import 0でも不要とは言えない。UI改修を理由に基盤・環境設定を変更しない。K|
|共通表示/入力 (25)|Radix UI 18中toast以外17（alert-dialog/avatar/checkbox/dialog/dropdown-menu/label/popover/progress/radio-group/scroll-area/select/separator/slot/switch/tabs/toggle/toggle-group）。他8：`class-variance-authority`, `clsx`, `date-fns`, `lucide-react`, `sonner`, `tailwind-merge`, `tailwindcss-animate`, `zod`。|共通部品/設定の参照を保持。全画面リビルド＝MUI等の新しい大型ライブラリ追加とはしない。置換するものだけ独立に本番向けbuild・操作を照合。P1〜4|
|機能時のみ利用の候補 (8)|`maplibre-gl`（地点）、`jspdf/qrcode`（PDF・QR、qrcodeは共有画面でも使用）、`@yudiel/react-qr-scanner`（2画面からdynamic）、`papaparse`（CSV）、`react-day-picker`（calendar）、`react-virtuoso`（名簿/出欠）、`recharts`（予定詳細/チーム集計/お知らせ既読）。|「旧フォームを外す」「日常画面の初期バンドルから外す」「全製品から削除」を別々に記録。Rechartsの日常画面外しはlazy-chartsだけでなく `information/[id]/read-stats.tsx:4` 等を照合。各機能の必要性とFの予算を検証。P2〜4|
|外部連動・別管轄 (3)|`googleapis`（Drive側）、`web-push`（通知輸送）、`jsonwebtoken`（既存基盤）。|新業務ロジックをこれに結合しないが、UI変更から物理削除の根拠は得られない。保護や実送を調査・変更しない。K|
|削除の**候補** (7)|製品・設定・通常スクリプトの明示import未発見：`@hookform/resolvers`, `react-hook-form`, `@radix-ui/react-toast`（現画面のtoastはsonner系）。孤立候補だけに到達：`react-markdown`, `remark-gfm`＝markdown-text、`next-themes`＝theme-provider、`vaul`＝drawer。|後続PRで採用する場合はK。一括削除しない。peer/設定/パッケージscripts/CI、生成bundleを照合し、正規UIに持込まないと決まったもののみmanifest＋lockを一緒に変更。クリーン環境で型・ビルド・該当操作を確認。P4|

合計 **11+25+8+3+7=54**。React/Next・Compiler・PWAに対し「grepで0だから削除」は適用しない。開発依存は今回の54に含めず、関連する型定義/CLI/テスト装置を自動連鎖削除しない。テストだけで必要なパッケージを全廃することも目的でない。

## 7. 将来の実装PRで残す退役証跡テンプレート

記録欄：`intent ID / 旧入口（発行・受取） / 旧画面・旧書込・旧取得 / 正規画面ID / 正規文脈（チーム・参加者・開催回・条件・日付） / 完了後・取消・戻る / 非同期の結果確認 / 影響先 / 残す理由 / 証跡SHA・環境 / U・W・D・K判定と担当`。対象ブランチでは変更前後のグラフとURLを採り、固定mainの件数を無条件に再利用しない。後続のDraft #38–51を丸ごと取り込まない。

**代表の1記録：チーム作成**  
旧：SidebarContent→/teams/create→CreateTeamWizard→旧createTeam→旧dashboard。スマホメニュー・LP/初回・入力画面の直URLも参照元に記載。新：START02でチーム名1項目→正規チームID確定→作成結果確認→M02/M04へ進める。戻る/取消時にチームは作らない。不明結果は再押下で重複作成せず確認。PCから作り、スマホ相当・直リンクから同じチームが開け、参加者を後日追加できること、元々チームがある時はそれを上書きしないことまで検証する。**先行 `/attendance-next` へリンクを書き換えただけ、入力が終わりtoastが出ただけではU/W不合格。**

## 8. 安全に外す順番と打ち切り条件

|段階・関連Issue|実装後に出す証跡／決定者|進めてよい条件、止める条件|
|---|---|---|
|P0：凍結基準・計測（#3/#37、#2）|Bの29ルート、17名前付きと名前外のトリガー、20 HTTPを対象SHAに固定。A/Dのintent別に「開く→保存→読戻す→戻る」の比較表。Fの基準測定と実配布物は別欄。|未確定を0扱いにしない。先行配備（#54）と全業務正式受入の違いを維持。|
|P1：通常入口と一縦スライス（#4/#8/#25、#5横断）|チーム作成→名簿→本人連携（#14と引継）→予定→本人回答。新シェルとPWA開始、PC/スマホ/空・複数チーム/初回/直URLをまず同じintentへ。|署名済み業務単位だけ入口を切替。継続的な旧UI選択スイッチは作らない。旧フォーム・二重書込に戻る条件が一つでも残ればその業務は未退役。|
|P2：業務単位の切替（#7/#9/#10/#14/#17/#18/#25/#30）|各業務の正常・取消/戻る・期限/競合・結果不明（G）、同一正規データの再訪が通る。発行者・受取者/通常画面・公開入口の一組を同じ変更で接続する。|画面だけ、Actionだけ、モックだけでは不可。保護維持を確認できない機能は独立管轄として停止、旧画面で代用しない。|
|P3：製品/外部入口の全照合（#3/#37/#2）|29のページ責任と外部入口ごとの「正規/終了案内/別管轄」を照合。キーボード・PC/スマホ・PWAの更新/復帰、合成メール・QR/PDF・ヘルプ・旧い履歴、戻り後の再読。S01〜S21（枝番含む23）へ証跡を対応、Fの受入と独立レビュー。|**旧業務への誤遷移0、通常Webの旧読取・旧書込0（合意した基盤・別管轄は明示）、知らない旧対象を新の成功と表示0。** 外部URLの現物配布を未確認なら「ソース確認済・実配布未確認」と分ける。|
|P4：物理的な掃除（#5/#37、独立レビュー）|孤立9・依存候補7・CSS/アセットごとに新SHAで再走査し、規約/証跡/ビルド生成後や履歴・紙の扱いを確認。使うならK、不要ならD。手元の台帳とビルド・試験結果で独立レビュー。|Web入口からでなく「最後の利用者・生成結果」から逆算。別配布物の利用判断不明ならAPI/資産の物理削除はHOLDして報告。DBのdrop・移行、本番キャッシュ操作、iOSや環境設定変更はこの段階にも含めない。|

**将来の統合・戻し方**：通常入口の差替えと新たな保存/読取契約は同一の小さなPRにまとめる。機能未対応は明記。回帰時は既知の検証済みコミット/配布物と利用者影響を特定して別途判断し、旧新間でデータを書き戻したり旧フォームへの自動フォールバックを設計しない。デプロイは明示承認とリリース判断がある場合のみ。**この調査で増えたのは退役の設計・静的証拠で、物理削除0、業務の正式受入加算0、配備0。**
