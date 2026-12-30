# C補完｜全srcの非重複・残り120ファイルの台帳

基点 main `a10b833d7775cfa631035349197c400fefbaabae`、固定仕様#38 `5f78c74`。既存C台帳（171ファイル）を維持し、同じ固定アーカイブの残り120ファイルを一ファイル一行で記載する。A（利用目的の67フロー）とB（画面ID・現行29ページ）の仕様、I（横断入口/統合の担当）との照合用。新規画面の正式パス確定や転送・削除はここでは実施・許可しない。変更案は新Web側の処理/表示・所有Issueのみ。保護・アクセス提供・内部実装・配備等の境界の中身は調査しない。コード・DB・本番・Issue変更、実環境試験なし。

## 判定凡例と分母

1 = そのまま（必要な回帰確認含む）、2 = 修正（正規契約へ再接続）、3 = 部分（有用部品・表示・入力の選別）、4 = 新規（現行ファイル行では0）、5 = 廃止（新Webの通常入口/旧責務から外す、物理削除ではない）。U/B = 境界のため未判定、変更せず独立レビュー待ち。行内でBを付記した2/3は通常表示または業務型のみの判定であり、付随する境界は未判定。既存Cにも同じB付記があるため、全291の分類数はアクセス等のレビュー済み件数を意味しない。


| 対象 | 1 | 2 | 3 | 4 | 5 | U/B | 合計 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 既存C台帳 | 55 | 45 | 38 | 0 | 33 | 0 | 171 |
| 補完120 | 5 | 38 | 24 | 0 | 6 | 47 | 120 |
| 全src | 60 | 83 | 62 | 0 | 39 | 47 | 291 |

固定srcの実ファイル一覧から、旧Cの対象集合（actions/server/lib/features/components全非テスト167＋app内4 Actions＝171）を差し引いた。補完はapp109＋基盤等11。旧集合と新集合の共通ファイル0件、和集合291件、漏れ0件。これは分類の網羅であり、動作確認・正式受入や部品の100%再利用を意味しない。

## 残り120ファイル（固定main）

| No. | ファイル | 判定 | Owner Issue | B画面ID／役割 | 置換又は保全方針 |
|---:|---|---|---|---|---|
| 1 | `src/app/(legal)/privacy/page.tsx` | 1 | #4（案内） | PUB04 | 本文保全。共通公開シェルへの表示適合のみ。 |
| 2 | `src/app/(legal)/terms/page.tsx` | 1 | #4（案内） | PUB04 | 本文保全。内容は今回変更しない。 |
| 3 | `src/app/.well-known/apple-app-site-association/route.ts` | U/B | #2（iOS非目標） | 境界 | iOS連携の既存設定。今回変更せず独立レビュー待ち。 |
| 4 | `src/app/_components/announcements-list-container.tsx` | 2 | #4/#17/#5 | N01 | 正規のお知らせ取得と未読・重要・取得不明を共通化。 |
| 5 | `src/app/_components/dashboard-announcements-client.tsx` | 2 | #4/#17 | H01/N01 | 重要なお知らせの最小投影、戻り先を統一。 |
| 6 | `src/app/_components/dashboard-announcements.tsx` | 3 | #4/#5/#17 | H01/N01 | 表示部品を選び、新read modelへ置換。旧一括供給を正本にしない。 |
| 7 | `src/app/_components/dashboard-events-client.tsx` | 2 | #4/#10/#5 | H01 | 既存の回答確認表示を新正規read modelから供給。未回答と要対応を分ける。 |
| 8 | `src/app/_components/dashboard-events.tsx` | 3 | #4/#7/#5 | H01 | 現在の投影/状態部品を再利用、ホーム専用の正規供給へ。 |
| 9 | `src/app/_components/events-list-container.tsx` | 2 | #4/#5/#7 | E01 | 正規月・日付の予定一覧とページングへ。 |
| 10 | `src/app/_components/team-event-list.tsx` | 3 | #4/#18 | H01/E01 | 日時行など表示だけ再利用しチーム専用の別一覧を廃止。 |
| 11 | `src/app/_components/team-member-list.tsx` | 3 | #25/#4 | M02 | 氏名・概要投影を選別し共通名簿へ。 |
| 12 | `src/app/about/page.tsx` | 2 | #4 | PUB02 | 公開案内に統合。実際に提供する機能の説明だけ残す。 |
| 13 | `src/app/api/account/delete/route.ts` | U/B | #4/#8 | I01 | アカウントの重要操作。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 14 | `src/app/api/announcements/[id]/read/route.ts` | U/B | #17/#4 | N02 | 既読の表示契約。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 15 | `src/app/api/announcements/[id]/route.ts` | U/B | #17/#4 | N02/N03 | 案内詳細と変更。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 16 | `src/app/api/announcements/route.ts` | U/B | #17/#4 | N01/N03 | 案内一覧・作成。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 17 | `src/app/api/calendar/[token]/route.ts` | U/B | #4/#18 | E01 | カレンダー連携。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 18 | `src/app/api/events/[id]/attendance/route.ts` | U/B | #10/#7 | E02/E03 | 回答結果。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 19 | `src/app/api/events/[id]/read/route.ts` | U/B | #4/#9 | E02/PUB01 | 既読の扱い。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 20 | `src/app/api/events/[id]/remind/route.ts` | U/B | #17 | D01 | 催促・配送状態。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 21 | `src/app/api/events/[id]/route.ts` | U/B | #18/#7 | E02/E05 | 開催回詳細・変更。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 22 | `src/app/api/events/route.ts` | U/B | #18/#4/#7 | E01/E04 | 開催回一覧・作成。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 23 | `src/app/api/family/route.ts` | U/B | #14/#8 | F01–F04 | 参加者別共有。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 24 | `src/app/api/files/route.ts` | U/B | #17/#18 | N03/E04 | 添付。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 25 | `src/app/api/sentry-example-api/route.ts` | U/B | #3 | OPS01 | 開発用・一般製品外。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 26 | `src/app/api/teams/[id]/archive/route.ts` | U/B | #25/#30 | M03/M06 | 在籍の終了と適用日。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 27 | `src/app/api/teams/[id]/route.ts` | U/B | #25/#30 | C01/M01 | チーム設定。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 28 | `src/app/api/teams/[id]/transfer/route.ts` | U/B | #30/#8 | C01 | 重要操作・担当の引継ぎ。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 29 | `src/app/api/teams/[id]/users/route.ts` | U/B | #8/#14 | C01/F02 | チーム担当・参加者共有。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 30 | `src/app/api/teams/route.ts` | U/B | #25/#4 | START02/M01 | チーム作成・一覧。既存HTTP境界の適合は未判定、変更せず独立レビュー待ち。新Webは必要時のみ正規業務契約を使用。 |
| 31 | `src/app/attendance-next/page.tsx` | 3 | #4/#8/#25 | H01/E01/START02 | 先行公開の通常UI入口は切替まで保全。正規ルート群の受入後に独立暫定入口を集約。 |
| 32 | `src/app/attendance-next/workspace.tsx` | 3 | #4/#25/#18/#10 | START02/M02/E04/E02 | 登録・公開・回答・確定読戻しは保全。分割した正規画面へ移す。旧/第3workspaceを正本にしない。 |
| 33 | `src/app/auth/callback/route.ts` | U/B | #8 | AUTH01 | 既存基盤を変更せず独立レビュー待ち。 |
| 34 | `src/app/error.tsx` | 2 | #4/#5 | SYS01 | 画面障害と保存未確定を分ける。戻る・再取得を明示。 |
| 35 | `src/app/events/[id]/attendance-list.tsx` | 2 | #10/#30/#5 | E03/E06 | 必要列を抽出し現在・確定済み対象の正規取得から表示。 |
| 36 | `src/app/events/[id]/attendance-row.tsx` | 2 | #10/#30 | E02/E03/E06 | 行の表示資産を再利用、回答・実績・訂正の意味を分離。 |
| 37 | `src/app/events/[id]/attendance-stats.tsx` | 3 | #30/#7 | E03/T01 | グラフと集計表示だけ選別。正規分母・確定値を供給。 |
| 38 | `src/app/events/[id]/attendance-summary.tsx` | 2 | #10/#30 | E03/T01 | 回答済み、未回答、参加予定等を定義通りに投影。 |
| 39 | `src/app/events/[id]/coach-check-button.tsx` | 5 | #30/#10 | E06 | 旧確認操作を新Webの正規実績・訂正へ置換、同じ意味として引き継がない。 |
| 40 | `src/app/events/[id]/edit-event-dialog.tsx` | 3 | #18/#7 | E05 | 入力部品だけ選別し正規の変更/中止フォームへ。 |
| 41 | `src/app/events/[id]/page.tsx` | 2 | #4/#7/#10/#18/#30 | E02/E03/E05/E06 | 同一開催回の通常詳細、運営、編集、実績。保存先・戻り先を統一。 |
| 42 | `src/app/events/event-detail-view.tsx` | 2 | #4/#10/#18 | E02/E03 | 詳細の表示ブロックを再利用し正規供給値と操作状態に置換。 |
| 43 | `src/app/events/events-client.tsx` | 2 | #4/#5/#7 | E01 | 月・チーム・表示形式・位置を復帰。全件推定の旧表示を置換。 |
| 44 | `src/app/events/page.tsx` | 2 | #4/#5/#7 | E01 | 正規の予定一覧ルート、目的別読取へ。 |
| 45 | `src/app/favicon.ico` | 1 | #4 | 公開/共通 | 既存の静的アイコンを保全。 |
| 46 | `src/app/global-error.tsx` | 2 | #4/#5 | SYS01 | 障害表示・再訪可能な戻りを揃える。 |
| 47 | `src/app/globals.css` | 2 | #4/#5 | 共通 | Material寄りの共通token。部品ごとの独自色・旧/新の二重tokenを避ける。 |
| 48 | `src/app/help/page.tsx` | 2 | #4 | PUB03 | 全入口の正規操作・文言と案内を一致させる。 |
| 49 | `src/app/information/[id]/delete-button.tsx` | 3 | #17/#4 | N03 | 確認UIを選別、新正規のお知らせ変更状態へ。 |
| 50 | `src/app/information/[id]/edit-announcement-dialog.tsx` | 3 | #17/#4 | N03 | 文章・入力部品を選別、公開と配送を別の確定状態で返す。 |
| 51 | `src/app/information/[id]/mark-read-trigger.tsx` | 2 | #17/#4 | N02 | 新規の正規閲覧/既読結果を連携、取得不明を未読確定にしない。 |
| 52 | `src/app/information/[id]/page.tsx` | 2 | #4/#17 | N02/N03/D01 | お知らせ詳細・新編集・配送確認を目的ごとに。 |
| 53 | `src/app/information/[id]/read-stats.tsx` | 2 | #17/#5 | N02/D01 | 必要な運営向け統計を正規read modelから遅延表示。 |
| 54 | `src/app/information/information-client.tsx` | 2 | #4/#17/#5 | N01 | 重要/未読/すべて、検索/戻りを維持。 |
| 55 | `src/app/information/page.tsx` | 2 | #4/#17 | N01 | 正規一覧ルート保全、日常の案内取得へ。 |
| 56 | `src/app/invite/family/[token]/join-button.tsx` | U/B | #14/#8 | F03 | 参加者単位の受領UIの新仕様あり。既存境界は変更せず独立レビュー待ち。 |
| 57 | `src/app/invite/family/[token]/page.tsx` | U/B | #14/#8 | F03/F04 | 旧家族一括の意味を新共有へ自動移植しない。既存境界は変更せず独立レビュー待ち。 |
| 58 | `src/app/invite/member/[token]/page.tsx` | U/B | #14/#8 | START01/F03 | 参加者の受領と対象確認。既存境界は変更せず独立レビュー待ち。 |
| 59 | `src/app/layout.tsx` | 2 | #4/#5 | 共通 | 新共通シェル・読み込み/通知等表示を統一。保護B部分は現状維持し独立レビュー。 |
| 60 | `src/app/loading.tsx` | 2 | #4/#5 | SYS01 | 共通読み込み・操作可能時点・画面ごとの状態。 |
| 61 | `src/app/login/page.tsx` | U/B | #4/#8 | AUTH01 | 表示は共通意匠/起点復帰の要求。既存境界は変更せず独立レビュー待ち。 |
| 62 | `src/app/manifest.ts` | U/B | #5/#3 | SYS01 | PWA開始・製品表示は#5。既存設定を変更せず独立レビュー待ち。 |
| 63 | `src/app/not-found.tsx` | 2 | #4 | SYS01 | 戻れるエラー状態/案内を整理。 |
| 64 | `src/app/offline/page.tsx` | 2 | #5/#4 | SYS01 | オフライン・未確定保存・再読の表示を整合。 |
| 65 | `src/app/onboarding/create-team-wizard.tsx` | 5 | #25/#4 | START02 | 旧種別→名前→確認を廃止、チーム名のみの単一フォームへ。先行公開保全。 |
| 66 | `src/app/onboarding/join-team-form.tsx` | U/B | #14/#4 | START01 | 参加開始という目的を正規入口へ。既存境界は変更せず独立レビュー待ち。 |
| 67 | `src/app/onboarding/link-from-public/page.tsx` | U/B | #9/#14 | F03/START01 | 単発回答と恒久共有を区別。現在の境界は変更せず独立レビュー待ち。 |
| 68 | `src/app/onboarding/page.tsx` | 2 | #4/#25/#14 | START01/START02 | 初回利用・参加・作成の表示を分け、作成を共通入口へ。B部分現状維持・別レビュー。 |
| 69 | `src/app/page.tsx` | 2 | #4/#5 | H01/PUB02 | 公開LPと内部ホームの表示を統一。暫定入口は通常移行受入まで保全。 |
| 70 | `src/app/public/events/auth/auth-client.tsx` | U/B | #9/#8 | PUB01 | 単発利用開始の表示要件。既存境界は変更せず独立レビュー待ち。 |
| 71 | `src/app/public/events/auth/page.tsx` | U/B | #9/#8 | PUB01 | 単発利用開始。既存境界は変更せず独立レビュー待ち。 |
| 72 | `src/app/public/events/view/page.tsx` | U/B | #9/#10 | PUB01 | 指定回と参加者の表示・回答結果の要件。境界は変更せず独立レビュー待ち。 |
| 73 | `src/app/public/layout.tsx` | U/B | #9/#4 | PUB01 | 独立公開画面の意匠/情報範囲の要件。境界は変更せず独立レビュー待ち。 |
| 74 | `src/app/reset-password/page.tsx` | U/B | #8/#4 | AUTH02 | 表示要件のみ。既存境界は変更せず独立レビュー待ち。 |
| 75 | `src/app/robots.ts` | U/B | #5/#4 | 公開基盤 | 公開ルート設計と照合が必要。既存定義を変更せず独立レビュー待ち。 |
| 76 | `src/app/sentry-example-page/page.tsx` | 5 | #3/#2 | OPS01 | 一般製品の完成分母外。独立した通常入口にはしない。現状保全・物理削除なし。 |
| 77 | `src/app/settings/account-tab.tsx` | U/B | #4/#8 | I01 | 本人設定表示だけ整理する要求。既存境界は変更せず独立レビュー待ち。 |
| 78 | `src/app/settings/family-tab.tsx` | 3 | #14/#4 | F01/F02 | 家族表示・入力部品を選別し参加者別共有の専用画面へ。B部分は別レビュー。 |
| 79 | `src/app/settings/page.tsx` | 2 | #4/#14 | I01/F01 | 本人設定を独立、共有は別目的地へ。 |
| 80 | `src/app/settings/settings-client.tsx` | 2 | #4/#14 | I01/F02 | 旧設定タブの意味を整理し共通画面・戻り先へ。 |
| 81 | `src/app/sitemap.ts` | U/B | #4/#5 | 公開基盤 | 正規公開ルートに対応する要件のみ。既存定義変更せず独立レビュー待ち。 |
| 82 | `src/app/super-admin/admin-team-row.tsx` | U/B | #2（初版対象外） | OPS01 | 内部運用表示。初版一般向け外、変更せず独立レビュー待ち。 |
| 83 | `src/app/super-admin/audit-logs-tab.tsx` | U/B | #2（初版対象外） | OPS01 | 内部運用表示。初版一般向け外、変更せず独立レビュー待ち。 |
| 84 | `src/app/super-admin/page.tsx` | U/B | #2（初版対象外） | OPS01 | 一般Web再設計外、変更せず独立レビュー待ち。 |
| 85 | `src/app/teams/[id]/dashboard/page.tsx` | 5 | #4 | H01/E01/M01 | チーム別二重ホームを正規目的地に集約。通常受入後に旧画面の責務終了。 |
| 86 | `src/app/teams/[id]/layout.tsx` | 2 | #4/#8 | M01/E01 | 正規チーム文脈・共通シェルの表示へ。既存境界は変更せず独立レビュー待ち。 |
| 87 | `src/app/teams/[id]/loading.tsx` | 2 | #4/#5 | SYS01/M01 | チーム切替の読込/未確定状態を共通化。 |
| 88 | `src/app/teams/[id]/members/group-dialog.tsx` | 3 | #25/#7 | M05 | グループ入力・選択部分を多重所属/任意単層分類へ。 |
| 89 | `src/app/teams/[id]/members/group-list.tsx` | 3 | #25/#7 | M05 | 一覧・検索・CSV UIを既存正規名簿へ。旧階層同期は引き継がない。 |
| 90 | `src/app/teams/[id]/members/invitation-manager-dialog.tsx` | 3 | #14/#25 | F03/F04/M03 | 案内の状態表示を選別し参加者別共有画面へ。既存境界Bは別レビュー。 |
| 91 | `src/app/teams/[id]/members/member-list.tsx` | 3 | #25/#30 | M02 | 旧セル投影は正規名簿と接続、全体検索/ページ/正規詳細へ。 |
| 92 | `src/app/teams/[id]/members/members-groups-client.tsx` | 3 | #25/#30 | M02/M05/M06 | 新名簿表示部品と状態を選別。旧write経路と混在させない。 |
| 93 | `src/app/teams/[id]/members/page.tsx` | 2 | #25/#4/#5 | M02–M06 | 既存の名簿入口を正規取得/登録/編集/グループ/年度へ。 |
| 94 | `src/app/teams/[id]/members/role-dialog.tsx` | U/B | #8/#14 | C01/M03 | チーム担当の表示要件。既存境界は変更せず独立レビュー待ち。 |
| 95 | `src/app/teams/[id]/members/team-user-list.tsx` | U/B | #8/#14 | C01/F02 | チーム担当と参加者共有を分ける表示要件。既存境界は変更せず独立レビュー待ち。 |
| 96 | `src/app/teams/[id]/members/types.ts` | 3 | #25/#8 | M02/M05 | 画面内型の有用部分のみ。#8共通契約が業務型の正本。 |
| 97 | `src/app/teams/[id]/page.tsx` | 5 | #4 | M01/E01/H01 | 一律の旧ダッシュボード遷移を正規目的地へ置換。遷移決定は#4。 |
| 98 | `src/app/teams/[id]/schedule/page.tsx` | 5 | #4/#18 | E01 | 共通予定一覧のチーム条件に集約、二重一覧の維持はしない。 |
| 99 | `src/app/teams/[id]/settings/archive-members-dialog.tsx` | 3 | #25/#30 | M03/M06 | 有効日/在籍終了の確認UI資産を選別。過去の名簿・履歴を変更しない。 |
| 100 | `src/app/teams/[id]/settings/general-settings.tsx` | 3 | #25/#30/#8 | C01 | 名前・定型設定の入力UIを選別。種別依存項目、重要操作の旧保存は移植しない。B。 |
| 101 | `src/app/teams/[id]/settings/grade-config-editor.tsx` | 3 | #25/#30 | M06/C01 | 年度設定のUI部品を選別、基準年・適用日を正規契約へ。 |
| 102 | `src/app/teams/[id]/settings/page.tsx` | 2 | #30/#25/#4 | C01 | 正規チーム設定、年度と重要操作の責務整理。 |
| 103 | `src/app/teams/[id]/settings/settings-client.tsx` | 2 | #30/#4 | C01/M06 | 設定区分を整理し正規保存・再表示。 |
| 104 | `src/app/teams/[id]/settings/template-tab.tsx` | 3 | #18/#17 | C01/E04/N03 | 有用なテンプレート入力UIを新規正規チームの設定へ接続。 |
| 105 | `src/app/teams/[id]/settings/types.ts` | 3 | #8/#30 | C01 | 設定の局所型を新契約の投影へ。重複定義の延命はしない。 |
| 106 | `src/app/teams/[id]/stats/charts-client.tsx` | 3 | #30/#5 | T01 | チャート表示のみ選別。期間・分母・対象時点の正規データだけ渡す。 |
| 107 | `src/app/teams/[id]/stats/lazy-charts.tsx` | 1 | #5/#30 | T01 | 遅延表示の薄い部品は維持。受入では実計測。 |
| 108 | `src/app/teams/[id]/stats/page.tsx` | 2 | #30/#7/#10 | T01/E06 | 開催確定値、現在値、明示訂正、集計を分離。旧全明細供給を新読取へ。 |
| 109 | `src/app/teams/create/page.tsx` | 2 | #25/#4 | START02 | 正規の名前のみ作成フォームへの同一入口。旧ウィザードは移植しない。 |
| 110 | `src/env.ts` | U/B | #3/#8 | 基盤 | 既存実行環境定義は変更せず独立レビュー待ち。設定値の調査なし。 |
| 111 | `src/hooks/use-media-query.ts` | 1 | #4/#5 | 共通 | 画面幅条件の再利用。PC/モバイルで業務を分けず形状のみ変更。 |
| 112 | `src/instrumentation-client.ts` | U/B | #3/#5 | 基盤 | 監視境界。変更せず独立レビュー待ち。 |
| 113 | `src/instrumentation.ts` | U/B | #3/#5 | 基盤 | 監視境界。変更せず独立レビュー待ち。 |
| 114 | `src/middleware.ts` | U/B | #8 | 基盤 | アクセス提供境界。変更せず独立レビュー待ち。 |
| 115 | `src/types/action-result.ts` | 3 | #8/#10/#25/#18 | 共通契約 | 共通結果型の有用部分を選別。確定/不明/競合を#8の正規契約に合わせる。 |
| 116 | `src/types/app.ts` | 2 | #8 | 共通契約 | 画面型と共通語彙を更新、旧ID型の誤用や別の正本を作らない。 |
| 117 | `src/types/supabase.ts` | 2 | #8 | 共通契約 | 発展する正規DB契約と生成型を一人の担当に集約。DB/境界変更は別レビューB。 |
| 118 | `src/utils/supabase/client.ts` | U/B | #8 | 基盤 | 既存DB接続基盤。変更せず独立レビュー待ち。 |
| 119 | `src/utils/supabase/middleware.ts` | U/B | #8 | 基盤 | 既存接続境界。変更せず独立レビュー待ち。 |
| 120 | `src/utils/supabase/server.ts` | U/B | #8 | 基盤 | 既存DB接続基盤。変更せず独立レビュー待ち。 |

## 統合引継ぎ
- 新モデルを呼ぶ現在の限定Workspaceは通常縦スライス成立まで保全。Bで定義した正規目的地・共通操作と結合してから暫定入口を集約する。
- 旧API18本＋公開/接続/その他の境界U/Bは変更しない。新Webの通常操作を新正規データ契約に揃える判断と、既存の境界処理の扱いを混同しない。#8と領域ownerの独立レビューを待つ。
- 旧画面の廃止は通常Web責務に対する設計判断。旧URL・既存データ・既存操作の意味を先にIの全入口台帳と照合し、Bの正規画面で業務が完遂できることをAのケースIDで確かめる。
- 新規10契約はC既存台帳の別分母。UIの新設や既存ファイルの追加を含むため、本表の分類には加算しない。
- 受入23業務、全29既存ページと20 route.ts、src291のファイル分類はそれぞれ異なる分母。旧ページの置換予定は正式受入結果ではない。
