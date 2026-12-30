# 第2次設計反映前のOpen Issue原文（2026-12-30）

元の本文を保全する。ここに示された旧手順は規範の最新版ではない。最新の固定仕様と統合設計、各Issueを優先。

---

# 原文 Issue #2

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/2

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
従来は単一チームの青少年スポーツを想定していたため、役職・家族・学年・閲覧と回答の意味が混在し、初期読み込みも重い。第4次本人合意に基づき、Web中心に再設計する。

## 2. 実装目的
出欠確認だけならチーム名と氏名からすぐ開始でき、必要に応じて学年・グループ・家族共有等を追加できる製品にする。

## 3. 確定仕様
- アカウント＝ログイン本人、役職・運営範囲＝チーム単位。日常役職表示と役職モードを廃止。兼任者も一画面。
- チームは一種類、作成は名前のみ。氏名のみで参加者登録。学年任意、DOBから自動／不明なら基準年度付き手動、通常自動進級。架空DOBなし。グループは複数所属・任意の一段分類（分類なし可）、分類は所属や運営権限を意味しない。
- 対象行：学年内は複数選択、必要ならグループで絞る。グループ内は複数選択、学年×グループは双方、行を追加して合算。選手の個別追加、重複除外。「そのうち」「対象を追加」と表示。閲覧対象と回答対象を独立。新規チームの公開既定は回答対象者のみ、全員公開へ変更可、予定単位例外。既定変更は以後新規予定のみ。全員は当該チームの適格利用者。
- P2：通常、新規追加者の初回回答のみ開催開始まで許可。チーム既定と予定例外で厳格締切可、元の対象者は無条件延長しない。P3：通常未来予定は入退団・グループ/学年追従、選抜・定員予定は固定、空席/超過確認、先着・待機なし。開催開始時確定。次年度の明確な条件は更新前に先行公開（現在対象0人も可）、未選択・不明・0人区別。
- P6：自分終了と管理可能な未受諾招待取消は対象・影響の1確認で即時。成立済み他者は終了依頼→相手承諾／拒否、依頼中は共有維持、依頼取消可。非同意の必要な例外のみ運営相談。別参加者・他の関係・履歴に連動させない。共同管理者全員が共有中の参加者について招待可、チーム別承認制任意。通常は「家族を招待」だけ。共有関係を家族という生活上のまとまり・通知先と分離。成人自己回答も共通、家族作成不要。
- 指定開催回×参加者の単発回答に登録不要。継続共有・チーム参加・スタッフ任命なし。回答は開催回×参加者一つ。通知配送を公開確定から分離。
- P9：開催後の対象、分母、回答、配信履歴は不変。例外の訂正は通常編集と分離して記録。新規加入時は過去のチーム共有情報および現在適格な限定公開案内の本文を閲覧できるが、過去の回答権利・分母・個人情報は別。
- P10：内部サービス運営機能、上位組織、全チーム横断人物台帳、無制限階層、汎用フォーム/ルールエンジンを初版対象外。

## 4. 対象範囲・対象外
Next.js/Supabase/PostgreSQLを維持するB案。現行UIや日時・計算・配信等の部品を合理的に再利用し、必要なモデル・取得・ルーティングを刷新。旧利用者・旧移行・互換・iOS・全書き直しを非目標とする。

## 5. 利用者・シナリオ
成人本人、未成年本人、共同管理者、保護者兼コーチ、複数チーム運営者、運営のみ。合成チームA8人とB、家族・班・学年を含む。

## 6. 画面・操作要件
チーム作成→氏名で名簿→予定作成→適格閲覧/回答→運営の集計→必要時の設定。余分な説明・装飾・確認を減らし、戻り・状態・未保存を保持。

## 7. データ・API契約
共通契約#8を先行し、#25名簿・学年/グループ、#7対象/閲覧/確定、#14参加者共有、#10回答、#9単発/共有閲覧、#18予定編集、#17配信、#30年度/訂正/集計へ分離。各画面の読取は用途別、結果差分更新。

## 8. 現行コード参考
- [package.json#L6-L60](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/package.json#L6-L60)
- [src/types/supabase.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/types/supabase.ts)
- [supabase/schema.sql](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/schema.sql)
- [src/lib/fetchers.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.ts)
- [src/server/event-service.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts)
- [src/server/attendance-service.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/attendance-service.ts)
- [next.config.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/next.config.ts)

## 9. 先行Issue・依存
実装の順序：①#3基準測定・#8契約 ②#4シェル・#25最小名簿・#14参加者連携、#5計測可能な部分 ③#7対象・#18単発・#10回答 ④#9・#17配信・#30年度履歴、#18複数回 ⑤#4/#5最終機能・性能 ⑥#37全業務受入。依存先の契約完成段階で先行するUI試作は可。

## 10. 並行作業時の責務・競合
共有ファイル ownerを各Issueで明確化。DB/公開型は#8が統合、#4シェル、#25名簿、#7対象、#10回答、#14共有、#9限定閲覧、#18予定、#17配信、#30集計。#3計測基盤と#5性能改善、#37統合受入を区別。

## 11. 受入条件
- [ ] 子13件すべてについて実装・CI・要求受入・性能を区分して記録し、#37で一連の業務が成立する。
- [ ] 旧前提/iOSは完成条件へ戻さない。新設計における履歴は維持。
- [ ] 設計文書・Issue・製品受入表の内容が一致。独立レビュー、未検証・失敗の明記。

## 12. テスト・性能測定
#3で最初に基準を測定、#5改善、#37再測定。目標：home/detail JS gzip≤350/400 KiB、PWA≤3MiB、反応≤100ms、保存≤800ms、home Auth＋DB API≤5、全画面再取得0、LCP/INP/CLSを記録。次段階250/300KiB、1MiB、50ms、500ms、3回。実測/静的/目標を分ける。

## 13. 完了成果物
設計正本、子Issue一覧、依存図、旧→新対応、実装・検証PR、合成データと再現手順、性能表、受入台帳。PRまで独立して成果を残し、本番操作は別承認。

## 14. 例外・非目標
本番DB削除・初期化・変更、本番配備・負荷、外部通知、追加費用、iOSは対象外。完全なUI/技術刷新が合理的な部分だけ実施。本人と合意済み仕様を再質問しない。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #3

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/3

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
最終資料 §6ではホーム認証3回＋DB API11回・PWA対象288件・PDFフォント約5.19MiB等の静的根拠が提示された。実操作時間・SQL時間・通信の実数は未測定。既存Issueのgzip試作比は実本番値ではない。

## 2. 実装目的
最初に隔離テスト環境で性能基準と再実行可能なCI・合成データを作る。

## 3. 確定仕様
20/80/300人、24/120回、複数班/学年/チーム、成人、兄弟、共同管理者、兼任者を用意。現行mainと以後の変更を同じ回線・CPU・ブラウザ・キャッシュ条件で測る。認証/HTTP/DB実行・転送・Hydration・操作可能時刻、保存確定、再取得回数を分ける。

## 4. 対象範囲・対象外
Web/PWA性能の測定契約とCI・合成環境のみ。改善そのものは#5、業務受入は#37。外部送信・実データ・本番負荷・新規有料サービスなし。

## 5. 利用者・シナリオ
低速回線の保護者、80/300名規模の管理者、低性能端末の兼任者が同じ結果を得る。

## 6. 画面・操作要件
ログイン後ホーム、予定一覧/詳細/回答、名簿、作成、設定、集計、繰返し、PWA導入と復帰。読み込みが消える時刻と主操作可能時刻を別測定。

## 7. データ・API契約
共通の測定タグ、コホートID、要求の数え方、端末・取得条件、応答量単位を統一。読み取り・書込み・取得時間を分け、失敗/空/対象不足を正常成功値に含めない。

## 8. 現行コード参考
- [package.json#L6-L12](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/package.json#L6-L12)
- [vitest.config.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/vitest.config.ts)
- [src/lib/fetchers.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.ts)
- [src/components/app-shell.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/app-shell.tsx)
- [next.config.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/next.config.ts)
- [src/app/loading.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/loading.tsx)

## 9. 先行Issue・依存
なし。最初の実装・性能比較の前提。#8は並行設計可能。

## 10. 並行作業時の責務・競合
計測・合成環境・CIは#3の責務。#5が改善、#37が統合シナリオを追加。対象ごとのコードに独自のベンチマーク規格を作らない。

## 11. 受入条件
- [ ] 固定条件/基点を記録して前後再測定可能。
- [ ] Web・PWA・DB/API・ブラウザの計測を独立記録し、型/単体/ブラウザ試験を再現可能。
- [ ] 未測定は未測定として可視化、外部通信・本番への負荷なし。

## 12. テスト・性能測定
home/detail gzip350/400KiB→250/300、PWA3MiB→1、反応100→50ms、保存800→500ms、Auth＋DB API5→3、全画面再取得0。LCP/INP/CLS、p50/p75/p95、コールド/ウォーム、低速を区別。DB負荷も測定。

## 13. 完了成果物
ベンチマーク・合成データ・CI設定、固定基準結果、コマンド/条件、実測と推定の分離台帳。

## 14. 例外・非目標
本番測定や目標達成の断定はしない。現状実測不能ならその理由と後続で埋める条件。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #4

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/4

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
現行共通シェル、最高役職表示、画面別取得は単一チームや兼任者の体験を損ねる。旧#4,#11,#12,#13,#16と個人設定部分の統合。

## 2. 実装目的
役職モードなしで、自分の回答、次の予定、運営の要対応を同じWeb/PWAへ統合し、画面遷移と待ちを削減。

## 3. 確定仕様
Owner等の常設役職表示をやめ、操作できるものを自然に表示。通常は未回答→次の集合、運営の要対応は必要な場合だけ。予定の閲覧範囲と回答を別表示。PC/スマホ同じ情報設計、複数チーム運営者にはチーム切替、単一チームは不要。画面種・日付・表示形式維持、別チームの固有データや下書きを持ち越さない。『自分の設定』は本人のみ、共有/チーム設定と分ける。

## 4. 対象範囲・対象外
共通シェル・ナビ・Home・予定/カレンダー/詳細・お知らせ・自分設定のUI統合。共有#14、名簿/チーム設定#25、回答#10、予定作成#18、配信#17、性能#5。

## 5. 利用者・シナリオ
保護者のみ、成人本人、コーチ、運営、兼任、単一/複数チーム、PCスマホ。

## 6. 画面・操作要件
主要入口：ホーム/予定/お知らせ/家族（共有あり時）、必要時運営。未回答は自分が回答する必要のある回のみ、閲覧だけは一覧から見る。共通予定詳細は運営時だけ人数、名簿/編集入口。選択月・検索・スクロール・未保存を保持。重要/未読/すべて、お知らせ本文は必要時。日常操作を1つ強調し、選択肢の優劣を演出しない。余分なカード、バッジ、長文説明不要。

## 7. データ・API契約
最小のシェル概要、画面単位のread model、対象・回答・未読・管理操作の返却契約。#7閲覧対象、#10回答、#14共有、#9過去情報、#17お知らせを利用し共通集計を壊さない。

## 8. 現行コード参考
- [src/components/app-layout.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/app-layout.tsx)
- [src/components/app-shell.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/app-shell.tsx)
- [src/components/sidebar-content.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/sidebar-content.tsx)
- [src/components/mobile-nav.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/mobile-nav.tsx)
- [src/app/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/page.tsx)
- [src/app/_components/dashboard-events.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/dashboard-events.tsx)
- [src/app/events/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/page.tsx)
- [src/app/events/[id]/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/page.tsx)
- [src/app/settings/settings-client.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/settings/settings-client.tsx)

## 9. 先行Issue・依存
#8共通契約先行。シェルと基本導線は#25/#14/#7と並行可能。最終統合に#10/#9/#17/#18の画面契約。

## 10. 並行作業時の責務・競合
シェル・ルート・共通詳細の構成は#4に集約。#25/#14は専用画面、#10回答部品、#18作成部品、#17配信、#5取得改善は契約に沿って接続。

## 11. 受入条件
- [ ] 兼任者は役職モード切替0、単一チームは切替要求0。運営操作と個人回答が共通詳細から必要時に利用可能。
- [ ] 直近20件外でも回答対象を見つける。最後の回答で同じ画面が次の集合に更新。
- [ ] 閲覧のみの予定に未回答表示なし、運営の分母と個人残数を分ける。
- [ ] 月/日、検索、スクロール、入力が戻りで保持。切替先にチーム固有情報が混在しない。
- [ ] 320/390/768/1440px・200%拡大・キーボードで必要情報/操作が見える。

## 12. テスト・性能測定
PCスマホの操作数、判断回数、最短動線、主要情報の開始時刻、HOME要求とJS（#3/5）。閲覧済/未回答の合成シナリオを統合。

## 13. 完了成果物
共通シェル・主要画面PR、画面比較・操作数・計測、共有/運営画面結合証跡。

## 14. 例外・非目標
日常画面の役職モードや内部権限表示、全画面独自要素、画面数を増やすだけの見せ方は非目標。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #5

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/5

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
静的調査で共通取得の重複、初期JS、過剰なPWA事前取得、保存後全画面更新を確認。実際の待ち時間は#3で先に測定。

## 2. 実装目的
初期表示から主要操作可能までの待ちを短くし、同じ操作結果の下で性能目標を達成する。

## 3. 確定仕様
認証と共通データ取得を共有し、画面別概要・詳細、必要時だけ重い地図・PDF・CSV・グラフ・作成フォーム。不要なN+1・全件取得・直列/過剰並列・重複を見直し、DB集計・ページング・実行計画で効果を比較。PWA事前取得を縮小、更新・ログアウト・別利用者・オフライン復帰で誤表示しない。通常保存確定後は該当行/件数・表示中の購読だけ更新、全画面再取得0。

## 4. 対象範囲・対象外
共通取得、キャッシュ、バンドル、PWA、再描画、リアルタイム更新性能。基準測定/CI#3、共通契約#8、画面機能#4/#25/#7/#10/#30等を利用。

## 5. 利用者・シナリオ
低速回線スマホ、Chromium/WebKit、低性能端末、300人の名簿、多チーム兼任、オフライン復帰。

## 6. 画面・操作要件
初期に最低限の表示と有効操作、最初に必要な画面から表示。スケルトンに置き換えただけでは完了としない。重い機能は押した時だけ動き、失敗時再試行。全件読込み中も関係のない操作を不必要に止めない。

## 7. データ・API契約
read modelと差分結果を使用し、キャッシュの鮮度/画面対象切替を明確にする。Auth/DB API要求、DB処理時間、転送量・操作可能時刻を区分して比較。履歴や個人情報の取り扱いを変更して高速化しない。

## 8. 現行コード参考
- [src/lib/fetchers.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.ts)
- [src/components/app-shell.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/app-shell.tsx)
- [src/components/realtime-tracker.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/realtime-tracker.tsx)
- [src/app/_components/dashboard-events.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/dashboard-events.tsx)
- [src/app/teams/[id]/members/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/page.tsx)
- [src/app/teams/[id]/stats/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/stats/page.tsx)
- [next.config.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/next.config.ts)
- [public/sw-logic.js](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/public/sw-logic.js)

## 9. 先行Issue・依存
#3ベースラインを先行。#8契約。#4/#25/#10/#30の更新後再測定。バンドル/PWA単独で不要な部分は早期着手可能。

## 10. 並行作業時の責務・競合
#5は最適化/取得/差分更新。共通シェル本体#4、型/契約#8、回答確定#10、統計#30、測定基盤#3と担当を分ける。共有ファイルは一名に実編集を集約。

## 11. 受入条件
- [ ] Home/detail初期JS gzip≤350/400KiB、次段階250/300。PWA≤3MiB→1MiB。比較条件明記。
- [ ] HomeのAuth＋DB API≤5→3。押下反応≤100ms→50、保存≤800→500ms、通常保存の全画面再取得0。
- [ ] 地図/PDF/CSV/グラフ等が不要な画面では初期読込みなし。名簿初期50件以下、統計全明細返却なし。
- [ ] PWA新規/更新/ログアウト/別利用者/通信復帰で必要操作。表示中の対象以外の更新で全ルート再取得しない。
- [ ] DB時間/要求数/転送/操作可能時刻を記録。目標未達は要因、改善候補、再測定条件として残す。

## 12. テスト・性能測定
#3同条件合成基準と再測定、p50/p75/p95、p75 LCP≤2.5s/INP≤200ms/CLS≤0.1、コールド/再訪/低速を区別。静的計数・過去試測・今回実測・目標を別表。

## 13. 完了成果物
取得・バンドル・PWA各改善PR、ベンチマーク、目標達成/未達、通信/SQL/転送/操作可能時間の前後比較。

## 14. 例外・非目標
本番負荷・実通知・新規費用、権利や機能の削除で数字だけ達成、失敗や空データを成功に混ぜることは非目標。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #7

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/7

# #7 P0｜開催回の対象条件・閲覧と回答の分離・未来予定の追従

- URL: https://github.com/shougayaki-1/attendance-record-hbrsc/issues/7
- 取得時状態: open
- GitHub最終更新: 2026-12-30T06:15:21Z
- コメント: 0

---

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
旧#7の公開時固定/一律和集合と現在の画面・集計別判定を撤回。閲覧と回答を分離し、将来対象と過去履歴を異なる状態として扱う。

## 2. 実装目的
どの回が誰に見え、誰が回答し、現在何人未回答であるかを共通化。新規入団者を通常未来予定に自動追加し、履歴を変えない。

## 3. 確定仕様
- 条件行：学年内/グループ内はいずれか、学年とグループを同じ行で指定すれば双方。行同士を合算し、個別参加者も追加可。重複除外。未選択・条件不明・確定0人を区別。
- 新規チーム閲覧既定は回答対象者のみ、全員公開へ設定変更可能。例外予定で変更可、後の既定変更は将来の新規予定のみ。閲覧できても他人の回答権や個人情報にはならない。
- 通常の未来予定は入退団/班変更/進級に追従。選抜・固定人数・定員は対象固定、空席/超過確認。先着・待機なし。
- 開催開始時対象確定。対象外になった人の回答履歴は残し、当該開催前の現在の分母から除外。再対象化で旧回答を自動復活させず要回答状態を明示。現在条件で過去分母を書き換えない。
- 開催日で年度・学年を評価。次年度条件が明確なら現在0人でも先行公開可。通常の未選択/不明は不可。
- 新規追加者の初回は通常開催開始まで可、厳格締切はチーム既定/予定例外、既存対象者は無条件延長しない。

## 4. 対象範囲・対象外
対象ルール、公開範囲と回答対象、未来対象更新、開始時確定、共通計算。作成UI#18、回答UI#10、単発/共有閲覧#9、通知#17、年度/正式訂正/統計#30。

## 5. 利用者・シナリオ
6年生大会を全員が見ても6年生だけ回答、3/4年のA班とGK班、未来入団者、定員遠征。

## 6. 画面・操作要件
対象は『参加対象』『そのうちグループで絞る』『対象を追加』。AND/OR表記なし。学年無効時はグループだけ。人数を即確認し、対象者は必要時に開く。通常作成で閲覧範囲を毎回選択しない。

## 7. データ・API契約
公開範囲、条件行・個別指定、対象追従/固定、締切方針、開催前の現在対象、確定対象履歴の契約を一つに。閲覧対象と回答対象の結果を別々に取得し、名簿・回答・配信・統計は目的ごとに整合させる。

## 8. 現行コード参考
- [src/lib/attendance-policy.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-policy.ts)
- [src/app/events/[id]/page.tsx#L110-L169](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/page.tsx#L110-L169)
- [src/app/_components/dashboard-events.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/_components/dashboard-events.tsx)
- [src/lib/grade-logic.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/grade-logic.ts)
- [src/types/supabase.ts#L433-L453](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/types/supabase.ts#L433-L453)

## 9. 先行Issue・依存
#8契約、#25名簿/グループ/学年の基本契約。UIは契約確定後#18/#10並行。

## 10. 並行作業時の責務・競合
共通対象・閲覧・開催時点の契約は#7がオーナー。#18フォーム/#10回答/#9限定閲覧/#17配信/#30統計が独自判定を持たないようにする。

## 11. 受入条件
- [ ] 8人で学年4班4重複2：合算6、絞り込み2。6年生全員と学年問わずGKのような複合行、個別追加と重複。
- [ ] 全員閲覧・6年生のみ回答で他学年に回答ボタン/未回答通知なし。
- [ ] 未来回で入退団/班移動/進級を自動反映、固定は変更されない。定員超過と空席が確認できる。
- [ ] 追加者の通常/厳格締切、既存対象者の締切、新年度の現0人先行、未選択/不明は区別。
- [ ] 開催開始後の対象・回答・分母は不変。取消や訂正とは分離。

## 12. テスト・性能測定
多重行・時点境界・対象状態の合成試験、20/80/300人・120回の同結果と取得量、対象更新の再実行で重複を検証。

## 13. 完了成果物
共通対象エンジンの製品契約・画面用プレビュー・履歴確定の成果、ケース表、受入・計測結果。

## 14. 例外・非目標
無制限の汎用条件式・分類自体の対象化、先着順/待機リスト、過去の自動再計算なし。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #8

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/8

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
旧家族への連携と運営役割、選手名簿の役割、予定対象が密結合。B案の新しい共通契約を先行確定しなければ並行実装で判定・型が重複する。

## 2. 実装目的
Next.js/PostgreSQL/Supabase基盤を保ち、チームと参加者を中核に個別共有、担当、予定、閲覧、回答、履歴等の意味と読み取り契約を一つにする。

## 3. 確定仕様
単一のチーム種別、チーム別の担当/役職、参加者は所属単位。アカウントと参加者、共同管理者、通知先、スタッフ任命を分離。グループ複数所属・任意一段分類（分類や所属のみで運営権限付与なし）。開催回×参加者の回答一意。閲覧と回答を別概念とする。未来対象追従・選抜例外固定・開始時確定、新年度先行、訂正履歴を支えられるモデル。個人情報は必要範囲に限る。

## 4. 対象範囲・対象外
設計/型/共通サービス契約、運営担当設定、共通取得の基盤。UIは#4、個別共有は#14、対象は#7、回答は#10、予定は#18、配送は#17。旧型・旧API維持のための別契約なし。

## 5. 利用者・シナリオ
成人本人、代理、保護者兼運営者、多チーム。操作に必要な担当範囲と、閲覧・回答・配送などの関係が混同されない。

## 6. 画面・操作要件
チーム管理の必要時だけ担当と範囲を表示。誰が何の操作を持つかを自然な文言で設定。日常の役職モード不要。選手・グループに含まれるだけで操作を増やさない。

## 7. データ・API契約
共通の語彙・必要状態・ID関係・データ整合条件、画面目的別概要と詳細の取得契約、更新確定値/差分/保留の表現を共有。チーム範囲は独立。将来の記録・履歴を維持。実際の認可実装方法は仕様文書で整合させる。

## 8. 現行コード参考
- [src/types/supabase.ts#L240-L259](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/types/supabase.ts#L240-L259)
- [src/types/supabase.ts#L764-L839](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/types/supabase.ts#L764-L839)
- [src/types/supabase.ts#L945-L976](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/types/supabase.ts#L945-L976)
- [src/types/app.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/types/app.ts)
- [supabase/schema.sql](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/supabase/schema.sql)
- [src/lib/fetchers.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.ts)
- [src/lib/permissions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/permissions.ts)

## 9. 先行Issue・依存
#3の計測方法の共通化と並行。#4/#25/#7/#14/#10/#18の先行契約。#5の取得最適化でも利用。

## 10. 並行作業時の責務・競合
DBモデル・共通型は本Issueで統合担当一人に集約。他担当は契約変更を合流点で提出し、独立画面/サービスの実装を担当。

## 11. 受入条件
- [ ] 同じ参加者・開催回に一つの回答。本人・共同管理者・運営を別概念として表現。
- [ ] 同一人物でも別チームの立場を独立し、分類や班の設定で自動的な担当拡張なし。
- [ ] 主要画面の概要/詳細/更新結果の仕様・対象不明/失敗の状態が共有される。
- [ ] 合成環境で将来年度、個別共有、閲覧/回答分離、履歴確定をモデルで表現。

## 12. テスト・性能測定
型・データ整合性の合成試験。画面の初期取得の最小項目を比較。実DBや侵入試験は対象外。

## 13. 完了成果物
共通型、データ/サービス設計文書、合成環境定義、契約テスト、チーム担当設定のPR。

## 14. 例外・非目標
上位組織・全チーム人物マスター、無制限階層、汎用ルールエンジン、新旧並存なし。既存実データの操作なし。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #9

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/9

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
恒久共有、単発回答、情報閲覧、回答対象が混在していたため、チーム加入前の情報も含めデータの意味を分離する。

## 2. 実装目的
登録不要の一回回答を維持し、閲覧だけの人は適切な共有予定を確認できる。回答リンクや共有予定が他の情報の閲覧を意味しない。

## 3. 確定仕様
単発は明示した一開催回・一参加者のみ、登録不要、恒久関連/スタッフ/他参加者の情報を付与しない。回答確定は#10と同一。ログイン後の『みんなの出欠』は適格な共有対象に氏名・回答状況・共有備考の必要な範囲、連絡先/私的備考等は含めない。閲覧のみのチーム利用者には予定情報、回答や未回答数の扱いは回答対象契約による。新規加入後、過去のチーム共有情報および現在適格な限定公開案内の本文を閲覧。過去の回答、分母、履歴、個人情報の範囲は別。

## 4. 対象範囲・対象外
単発回答の製品契約・画面、共有名簿、過去共有情報の読み取り。#14継続共有、#7対象・公開範囲、#10回答、#17通知配送、#4主要UI。

## 5. 利用者・シナリオ
メールの個別回答、6年生の大会を閲覧だけ、入団直後に過去のお知らせを開く、兄弟別の回答。

## 6. 画面・操作要件
個別リンクから対象回と参加者のみを確認し回答。追加登録は要求しない。ログイン利用者の詳細は共有範囲に応じて本文・回答・共有一覧を表示し、不要な統計・連絡先を混在させない。

## 7. データ・API契約
対象回/対象参加者、回答結果の契約は#10。継続共有・通知先は独立。過去の本文閲覧に現在の適格性を用いても、開催後の対象確定や回答履歴は変更しない。

## 8. 現行コード参考
- [src/actions/public-actions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/public-actions.ts)
- [src/app/public/events/[token]/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/public/events/%5Btoken%5D/page.tsx)
- [src/components/public-attendance-list.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/public-attendance-list.tsx)
- [src/app/events/[id]/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/page.tsx)
- [src/lib/attendance-utils.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-utils.ts)

## 9. 先行Issue・依存
#8、#7、#14、#10。#4と#17が利用する読み取り/単発の契約を先行整理。

## 10. 並行作業時の責務・競合
単発と共有閲覧の入口・契約は#9。対象・閲覧条件基盤#7、回答#10、継続共有#14、通知#17、画面統合#4。

## 11. 受入条件
- [ ] 1回×1参加者の登録不要回答が成立し、家族/スタッフ権利は増えない。
- [ ] 閲覧全員・回答6年生で他学年は本文だけ、回答/未回答には入らない。
- [ ] 新規加入した現在適格者が以前の限定公開本文を閲覧可能、過去分母・回答は不変。
- [ ] 共有名簿は合意した3項目、遅刻早退予定の具体時刻・非公開備考・連絡先は個人情報の方針と区別。
- [ ] 単発の締切・中止・再回答の状態が通常の回答契約と一致。

## 12. テスト・性能測定
合成画面で単発/継続共有/閲覧のみ・新規加入の結果を確認。個人情報の実データと試験配送先は使用しない。未展開共有一覧の初期取得0。

## 13. 完了成果物
単発回答画面/契約、共有・過去閲覧画面、合成受入と取得項目表。

## 14. 例外・非目標
恒久共有への暗黙変換、過去公開全件の無条件全員開放、旧リンク互換は不要。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #10

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/10

# #10 P0｜開催回×参加者の回答・状態遷移・保存差分

- URL: https://github.com/shougayaki-1/attendance-record-hbrsc/issues/10
- 取得時状態: open
- GitHub最終更新: 2026-12-30T06:15:27Z
- コメント: 0

---

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
本人・代理・共有と閲覧が混在し、旧表示は保存成功後に全ページを再取得する。開催前の追従対象と過去回答を区別する必要がある。

## 2. 実装目的
閲覧できる人のうち実際の回答担当者が、必要な一つの回答を安心して保存し、関係する件数だけ更新する。

## 3. 確定仕様
#7の対象・締切・開催確定契約を使用。本人/共同管理者/単発リンクは同じ開催回×参加者の回答一つ。初回出席・欠席は1操作、変更/遅刻早退/備考は必要入力を確認して保存。未回答、回答済、再回答待ち、対象外履歴、締切/中止、未確定失敗を分ける。対象外/開催後の通常回答なし、正式訂正#30。本人以外が代理で答えても二重計上なし。

## 4. 対象範囲・対象外
共通回答サービスと参加者の回答UI・状態・確定差分。#9単発は同じ業務結果を使う。運営側一覧#4、配信#17、正式訂正#30。

## 5. 利用者・シナリオ
兄弟の片方、成人本人と共同管理者、閲覧のみ、締切後に追加された対象者。

## 6. 画面・操作要件
ホーム/予定の回答欄を共通化。兄弟ごとに選択、押下は即反応し未確定を表示、確定で該当行と残数だけ更新。通常時ページ全体を再取得しない。締切/中止/通信失敗を説明して必要な一操作へ。

## 7. データ・API契約
開催回×参加者の確定値と版/更新時刻、差分・未確定/失敗状態。共有・対象・締切の契約を適用。対象外の回答は履歴として保存し現在の対象分母には含めない。

## 8. 現行コード参考
- [src/server/attendance-service.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/attendance-service.ts)
- [src/app/events/[id]/attendance-row.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/attendance-row.tsx)
- [src/app/events/[id]/attendance-list.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/attendance-list.tsx)
- [src/lib/attendance-policy.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-policy.ts)
- [src/components/realtime-tracker.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/realtime-tracker.tsx)

## 9. 先行Issue・依存
#8、#7、#14の共有結果。#18の単発登録との結合。#9単発/#4ホーム/#17未回答で使用。

## 10. 並行作業時の責務・競合
回答と状態の正本を本Issueで担当。#7条件計算、#9単発リンク導線、#4画面統合、#5差分購読、#30正式訂正は各責務。

## 11. 受入条件
- [ ] 兄弟の片方の出欠即時回答だけ変更。本人＋代理の操作の結果は一つの回答・件数。
- [ ] 8人/対象6/回答4→5/未回答2→1。閲覧のみの利用者には未回答なし。
- [ ] 将来追加者の締切通常/厳格、既存者の締切、開始時確定・中止による回答可否。
- [ ] 通信断/重複操作/同時回答/結果不明で見かけの成功や重複なく、次にできる操作が明確。
- [ ] 通常保存後全ページ再取得0、他の兄弟を再読込みしない。

## 12. テスト・性能測定
合成ケース・状態表、操作回数、反応100ms→50、保存800ms→500ms、通信/DB時間、確定後要求と別端末更新を計測。

## 13. 完了成果物
回答契約とUI、状態表、各経路同一の合成試験・計測結果。

## 14. 例外・非目標
実参加自動推定、履歴を書き換える通常訂正、全画面再取得、旧API互換は非目標。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #14

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/14

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
旧世帯単位の連携は成人本人、別居、複数兄弟、任意代理に自然に対応しない。通知やスタッフ役割との混同も解消。

## 2. 実装目的
生活上の『家族』は参加者をまとめる便利なUIとし、誰がどの参加者を見て回答できるかを個別に管理する。

## 3. 確定仕様
- 成人/未成年本人/保護者/共同管理者を共通参加者連携で扱う。成人に家族作成不要。運営者の初回参加者連携とスタッフ任命を別操作。
- 全共同管理者が共有中の参加者について新たな家族等を招待可能。通常は『家族を招待』、複数参加者一括・個別、後から新しい参加者を既存相手へ追加共有。不関連兄弟を自動追加しない。チームの任意承認制は設定変更可。
- P6：自分の共有終了、管理できる未受諾招待取消は対象/影響1確認で即時。成立済み他者は『共有終了を依頼』、相手承諾/拒否で処理、依頼中は共有維持。依頼取消可、拒否/無応答の必要な例外だけ運営に相談、無同意解除と役割拡張なし。関係・履歴・通知先の連鎖変更なし。

## 4. 対象範囲・対象外
継続的な参加者共有・初回連携・招待/承認・解除、家族概要UIと設定。単発回答/過去閲覧#9、通知先配送#17、名簿#25、回答#10、シェル#4と分離。

## 5. 利用者・シナリオ
兄弟2名、成人自己参加、別居家庭、保護者兼コーチ、運営承認チーム、既存相手への新選手追加。

## 6. 画面・操作要件
家族一覧は参加者をまとめて表示、相手と対象を確認し招待。通常は複雑な共有管理者・再招待・世帯統合などを表示しない。行に共有中/招待中/終了確認中、解除依頼は相手が1操作で承諾/拒否。例外相談だけ別入口。

## 7. データ・API契約
共有は参加者と利用者の関係。招待保留・成立・取消・終了依頼・終了の状態、承認の必要性と結果、共有終了日時/履歴。別チームや他の関係は作用範囲外。通知先＝別契約。

## 8. 現行コード参考
- [src/server/family-service.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/family-service.ts)
- [src/actions/family-actions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/family-actions.ts)
- [src/actions/member-invite-actions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/member-invite-actions.ts)
- [src/app/settings/family-tab.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/settings/family-tab.tsx)
- [src/app/settings/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/settings/page.tsx)
- [src/app/invite/member/[token]/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/invite/member/%5Btoken%5D/page.tsx)

## 9. 先行Issue・依存
#8共通契約、#25参加者ID・チーム設定基本。#9単発/#10回答が使う共有結果を先行提供。

## 10. 並行作業時の責務・競合
継続共有・招待・解除サービスと専用UIは#14。個人設定の外枠#4、名簿のリンク入口#25、単発#9、通知配送#17。共通DB/型は#8で統合。

## 11. 受入条件
- [ ] 成人本人が家族なしで参加、兄弟2人をまとめて/片方だけ共有、追加共有。
- [ ] 招待された共同管理者も招待でき、対象を誤拡張しない。承認OFFは通常操作完了、ONは承認前に成立しない。
- [ ] 自分終了/未受諾取消は即時、他者の終了依頼中は維持、承諾で当該関係だけ終了、拒否/取消/無応答で勝手に終了しない。
- [ ] 問題時のみ運営相談。別の兄弟/共有者/チーム・過去回答・通知先に影響しない。
- [ ] 二重操作/競合/不成立・対象変更を合成ケースで確認し、状態と件数が一致。

## 12. テスト・性能測定
合成ユーザーで招待/成立/承認/終了フロー、画面の操作数・取得範囲・通常の招待所要時間比較。現実の通知は外部に出さない。

## 13. 完了成果物
参加者共有サービス・新UI・招待/終了状態表・受入ケース、結果・操作画像。

## 14. 例外・非目標
世帯全体の統合/強制家族作成、役職自動付与、他者の無同意解除、旧家族データの移行は非目標。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #17

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/17

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
公開と配送待ちの混在、対象/宛先/人数定義の不一致、旧iOS配送前提を整理。#17,#21〜24を業務単位に統合。

## 2. 実装目的
公開確定後の配送を独立させ、必要な家庭/個人への通知や未回答連絡を確認して実施できる。

## 3. 確定仕様
通知先と恒久共有は独立。閲覧者数・参加対象数・回答者数・配送数を別に扱う。受信者ごとに対象参加者/複数回をまとめ、指定回・参加者の単発回答リンクを含められる。公開完了は配送結果を待たない。予約・未回答への手動確認・訂正通知・失敗先だけ再送、通知先なし・成立待ち・失敗・状態不明を区別。添付本体は必要時、ファイル単位失敗/再試行・実上限。外部送信なしの合成受入。

## 4. 対象範囲・対象外
メール/Web Push/通知設定・配信管理・お知らせ作成/訂正・催促・添付のWeb契約。予定作成#18、対象#7、単発#9、共有#14、画面一覧#4。

## 5. 利用者・シナリオ
7参加者/6家庭/通知可能5、兄弟/別居家庭、期限切れ、回答中の未回答者、複数回練習。

## 6. 画面・操作要件
通常公開は送信待ち無し。お知らせは件名/本文/対象、追加設定は必要時。選手・受信者・通知可能先を分けて確認。未回答連絡は送る前に最新件数を確認、予約/要対応/履歴を分け、失敗先のみ再送。添付は成功/失敗/残りを示す。

## 7. データ・API契約
予定公開と通知受付を独立した確定結果とし、配送結果・予定回・対象者/受信者の関係と履歴を保持。単発は#9、先行する対象・回答状態は#7/#10の契約。通知先の追加で恒久権利を作らない。

## 8. 現行コード参考
- [src/server/event-service.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts)
- [src/server/announcement-service.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/announcement-service.ts)
- [src/actions/event-actions.ts#L310-L476](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/event-actions.ts#L310-L476)
- [src/lib/push-notification.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/push-notification.ts)
- [src/actions/announcement-actions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/announcement-actions.ts)
- [next.config.ts#L30-L36](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/next.config.ts#L30-L36)

## 9. 先行Issue・依存
#8、#7、#14、#10、#9、#18の公開契約。先に合成配送インターフェースを作り#18と接続。

## 10. 並行作業時の責務・競合
配送・宛先・お知らせ処理と配信管理は#17。#18公開処理、#9単発回答、#14継続共有、#4一覧/詳細と独立。共有型は#8。

## 11. 受入条件
- [ ] 7人/6家庭/通知可能5、3開催回の初回通知は受信者別5件。連絡先なしを参加対象から除外しない。
- [ ] 回答で未回答2→1・通知可能1→0、確認時に古い相手を送信しない。
- [ ] 送信が遅くても公開確定。失敗1件再送で成功先/予定/掲示を増やさない。
- [ ] 添付上限直下/直上、ファイル単位失敗・再試行でも本文/成功済添付保持。初期一覧で添付本体取得0。
- [ ] 閲覧者数/回答対象/回答済/通知可能受信者を別々に表示。

## 12. テスト・性能測定
合成配送先、20/75名、80/300名・複数回、要求数/実行時間/応答量・添付メモリを測計。公開受付≤2s→1s、配送完了と別。

## 13. 完了成果物
配送/配信管理・お知らせ・添付・催促のPR、再送と通知件数のケース表、性能証跡。

## 14. 例外・非目標
実利用者への送信、外部サービス追加契約、iOS配送互換、一律のファイル上限拡張は非目標。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #18

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/18

# #18 P0｜予定作成・公開・繰返し・変更中止と履歴

- URL: https://github.com/shougayaki-1/attendance-record-hbrsc/issues/18
- 取得時状態: open
- GitHub最終更新: 2026-12-30T06:15:31Z
- コメント: 0

---

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
旧#18〜20は年度境界の一律下書きや公開時固定を前提。最終仕様の閲覧既定、対象追従、次年度先行、履歴維持に置換。

## 2. 実装目的
初回予定を素早く作成し、単発/繰返し、公開前確認、例外変更、中止/再回答を同じ操作体系で実現。

## 3. 確定仕様
予定名・開催日・必要な集合/開始/終了/場所・回答対象。通常公開範囲はチーム既定（新規チームは回答対象者のみ）、予定単位で変更。チーム既定変更は今後の新規予定だけ。通常は対象自動追従、固定例外。次年度条件明確/現在0人なら先行可、未選択/不明とは区別。締切既定・厳格例外。複製は旧回答/既読/配信結果を持たない。繰返しはシリーズ・開催回を区別。日時/対象変更に伴う維持/再回答を選択、中止は通常削除で履歴消去しない。公開確定は配送結果を待たない。

## 4. 対象範囲・対象外
予定作成/編集/単発/シリーズ/下書き/予約/中止・再回答。対象解釈#7、回答#10、配送#17、正式訂正#30、統合読み取り#4。

## 5. 利用者・シナリオ
単発練習、大会、3月/4月の毎週練習、場所変更、中止と回答済選手。

## 6. 画面・操作要件
主フォームは最小項目。閲覧範囲、固定、期限厳格、定型、添付は例外/必要時。確認に人数・対象条件・公開範囲を自然な表示、対象者内訳は展開時。繰返しは候補日を一覧で除外。変更は『この回だけ』初期値。

## 7. データ・API契約
予定/シリーズ/回の識別、下書き/公開/中止、対象ルール、公開範囲の値、変更履歴、再回答の状態、配送受付契約。開催時対象確定は#7の正本、回答#10。

## 8. 現行コード参考
- [src/actions/event-actions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/event-actions.ts)
- [src/server/event-service.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/server/event-service.ts)
- [src/app/events/[id]/edit-event-dialog.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/events/%5Bid%5D/edit-event-dialog.tsx)
- [src/lib/schemas.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/schemas.ts)
- [src/lib/attendance-policy.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-policy.ts)

## 9. 先行Issue・依存
#8、#7、#25基本設定。#10と並行し、#17が利用する公開/変更の通知契約を決める。最初は配送を合成スタブ化し、#17完了で結合。

## 10. 並行作業時の責務・競合
予定保存・作成画面・シリーズ/変更中止は#18。#7条件、#10回答、#17配送、#30訂正、#4画面読み取りを分離。

## 11. 受入条件
- [ ] チーム既定を普通の作成から隠し、例外だけ変更できる。以前の予定の公開範囲は変化しない。
- [ ] 集合7:45・開始8:00・終了10:00、単発/複製、閲覧全員/回答6年生の1回が成立。
- [ ] 3月/4月の明確な未来条件を先行公開できる。対象不明・未選択は公開不可。
- [ ] 2/7,21,28の3回、14除外、21のみ会場変更。回答維持/再回答/中止で別回・過去状態を保存。
- [ ] 連打/再試行で複製・重複公開しない。配送失敗により公開を誤って失敗扱いしない。

## 12. テスト・性能測定
日付・JST・年度境界、回単位編集と再回答、対象人数と画面、通知を待たない公開受付の合成試験。公開確定≤2s→1s目標。

## 13. 完了成果物
単発と繰返しフォーム、変更中止機能、状態表、合成業務試験と性能。

## 14. 例外・非目標
過去回の自動変更、閲覧範囲の一律再設定、全回一括変更の暗黙選択、旧互換なし。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #25

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/25

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
現行の学校/一般チーム選択、DOB必須、名簿全件取得と班同期は開始・運営の負担。学年とグループ分類の意味を分離する。

## 2. 実装目的
チーム名と氏名1項目で開始でき、必要になった時に学年・グループ・項目カタログを有効にし、名簿を軽く管理する。

## 3. 確定仕様
- チーム一種類、名前のみで作成。氏名のみ登録可能。追加項目は固定カタログで必要なものだけ。学年はDOB計算/不明なら基準年度付き手動、通常自動進級・例外修正。架空DOBなし。
- グループは多対多。練習・委員会・大会など任意の一段分類、分類なし可。分類自体は所属・運営権限・一括公開対象を意味しない。必要時のみ設定。
- 入退団・所属は適用時点を持つ。固定IDと同姓同名を区別。CSVは差分を確認し再実行で重複しない。

## 4. 対象範囲・対象外
チーム作成・チーム設定基本項目、名簿検索・登録・CSV・グループ管理・学年設定。共有招待#14、年度処理/集計#30、対象追従#7、シェル#4と分離。

## 5. 利用者・シナリオ
一般成人のチーム、複数学年の少年団、GK班と委員会を兼任する参加者、300人の運営者。

## 6. 画面・操作要件
チーム名→作成。名簿初回に任意機能を案内し、後で設定変更。名簿は氏名/共有状態、学年・班は有効時のみ。初期50件以内で全体検索・要対応、PCは一覧と詳細、スマホは行から詳細。連続登録/一括登録/CSVで入力負担を軽減。

## 7. データ・API契約
名簿IDとチーム、在籍時点・グループ所属を保持。学年ラベルは開催年に評価。追加項目未入力と値を区別。CSVで入退団・更新・空欄を曖昧にしない。#7に必要な条件・有効期間を公開契約へ。

## 8. 現行コード参考
- [src/app/onboarding/create-team-wizard.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/onboarding/create-team-wizard.tsx)
- [src/components/member-dialog.tsx#L117-L165](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/member-dialog.tsx#L117-L165)
- [src/actions/member-actions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/member-actions.ts)
- [src/actions/group-actions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/group-actions.ts)
- [src/lib/grade-logic.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/grade-logic.ts)
- [src/app/teams/[id]/members/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/members/page.tsx)
- [src/components/csv-manager.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/components/csv-manager.tsx)

## 9. 先行Issue・依存
#8共通契約。#4シェルと並行。#7対象/#30年度の必須契約を先行確定。#14と共有状況・入口のみ連携。

## 10. 並行作業時の責務・競合
名簿・グループ・CSV・チーム基本設定は本Issue。DB/型は#8。対象の業務判定は#7、学年経過と年度履歴は#30、家族招待は#14/9。

## 11. 受入条件
- [ ] 氏名のみの登録後に予定を作れる。学年なしの参加者にDOBを強制しない。
- [ ] 2026年度2016/3/31・4/1・4/2は小5/小5/小4、2027は小6/小6/小5。DOBなし手動学年も正しく進級し、例外修正可。
- [ ] 分類なしA/B、練習/GK/委員会など複数所属。一参加者が重複計上されない。
- [ ] 300人の51人目以降検索、50件境界CSV、氏名重複/適用日の確認、未保存が成功と表示されない、変更なし同期の書込0。

## 12. テスト・性能測定
合成80/300人、50件CSV境界。氏名のみの入力数、初期行/要求/JSON量、検索復帰、差分書込を測定。300人班更新≤3s→1s目標。

## 13. 完了成果物
チーム作成/設定、名簿・CSV・学年グループ、再利用可能な名簿概要契約、合成テストと画面/性能証跡。

## 14. 例外・非目標
背番号・ポジション・連絡先は必要性と用途が確かな固定項目に限定。汎用フォーム、上位企業階層、無制限分類階層、旧CSV互換なし。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #30

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/30

# #30 P1｜年度・開催確定・明示訂正・集計・チーム設定

- URL: https://github.com/shougayaki-1/attendance-record-hbrsc/issues/30
- 取得時状態: open
- GitHub最終更新: 2026-12-30T06:15:35Z
- コメント: 0

---

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
旧年度計画は一律に次年度を下書き、卒業・現在の班で過去を再集計する可能性。新年度の先行公開と未来対象追従を前提に履歴の意味を統一する。

## 2. 実装目的
進級・入退団・班の変更が将来予定に作用しても、開催後の対象や出欠集計が変化しない。例外の訂正だけを明示的に実施。

## 3. 確定仕様
開催日の年度/学年/所属で対象を評価し、明確な次年度予定を年度更新前にも公開可能（現在対象0人は許容）。開始時確定後は自動更新しない（#7）。手動学年は基準年度から通常進級。卒業・退団・継続例外と適用日を管理。P9訂正は通常編集と区別し、変更前後/理由/操作者/時点等の履歴を維持。回答済・未回答・再回答待ち・参加予定を区別、回答を実参加と推定しない。開催前分母と開催後確定分母を別として扱う。

## 4. 対象範囲・対象外
年度設定、進級/退団の例外、適用日、正式訂正、運営統計、設定の定型・重要な管理導線。名簿/学年/グループ基盤#25、対象確定#7、回答#10、配信#17。

## 5. 利用者・シナリオ
年度更新前の4月練習、卒業後も過去の3月練習を閲覧、予定開始後に回答履歴の誤りを訂正する運営者。

## 6. 画面・操作要件
通常時の進級は自動、例外のみ確認。年度タブは変更点を中心に。統計の分母/期間を明示し、対象なしは0%と混同しない。訂正は通常の予定・回答UIと別の操作と影響確認。定型設定・所有者引継ぎ・チームの重要操作は必要時。

## 7. データ・API契約
適用時点、開催確定対象/回答履歴、現在対象、訂正履歴、統計の定義。履歴を現在名簿から再計算しない。サーバ側で必要な集計のみ返し全明細を初期渡ししない。

## 8. 現行コード参考
- [src/lib/grade-logic.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/grade-logic.ts)
- [src/actions/member-actions.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/actions/member-actions.ts)
- [src/app/teams/[id]/settings/archive-members-dialog.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/settings/archive-members-dialog.tsx)
- [src/app/teams/[id]/stats/page.tsx#L34-L63](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/stats/page.tsx#L34-L63)
- [src/app/teams/[id]/stats/charts-client.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/stats/charts-client.tsx)
- [src/app/teams/[id]/settings/page.tsx](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/app/teams/%5Bid%5D/settings/page.tsx)

## 9. 先行Issue・依存
#8、#25学年/班/在籍、#7現在/確定対象、#10回答、#18複数回、#17配信状態。初期契約は#7と先に合意、集計は後続。

## 10. 並行作業時の責務・競合
学年・班登録#25、開催時対象の契約#7に従い、年度例外/確定後訂正/統計は#30。チーム基本設定#25と衝突しないよう設定内の責務を分ける。

## 11. 受入条件
- [ ] 4/1生まれ、DOB不明手動学年の進級、3/31→4/1の開催日評価。次年度0人予定へ自動追加。
- [ ] 退団/進級/班変更でも過去の保存回答と分母が不変。
- [ ] 開催後の明示的訂正だけ旧状態を含めて履歴を確認でき、通常編集からは行わない。
- [ ] 対象6・回答4・未回答2で回答率66.7%、遅刻/早退は参加予定、欠席は回答済のみ、対象0は対象なし。
- [ ] 通常設定の初期取得で定型4種や全統計明細が不要。

## 12. テスト・性能測定
合成年度・回別履歴・統計、80×24と300×120回のDB集計応答量・時間・HTTP回数、同一操作の再実行、PC/スマホの表示整合。

## 13. 完了成果物
年度・訂正・統計PR、分母とケース表、履歴確認の再現手順、性能比較。

## 14. 例外・非目標
過去の一括変更、実参加推定、次年度一律未公開、追加のサービス内部管理機能は非目標。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)


---

# 原文 Issue #37

https://github.com/shougayaki-1/attendance-record-hbrsc/issues/37

親 #2 ／ Web・PWA最終再設計 ／ 最終再編・実装対象

> 既存利用者・旧DB/API・iOS・新旧併存・既存データ移行を対象としない。一方、今後のデータの正確性、プライバシー、履歴の保全を維持する。実装は合成環境で行い、本番DB操作・本番配備・実通知・追加課金は別途承認。調査基点 efdeff88bdf1718d9eb1154ed523eea1ebe0c3db。実装時は最新mainと#2の最終仕様を確認する。

## 1. 背景と課題
旧#37は旧データ移行/新旧比較とiOSが完成条件だった。現在の利用者なし・旧互換不要の最終仕様に置換。

## 2. 実装目的
同じ合成チームで初回利用から開催後履歴まで、実装とUI/性能を統合受入し、完成・未完を説明可能にする。

## 3. 確定仕様
親#2の14本Issue体系と最終仕様を正本に、参加者、チーム、家族、閲覧/回答、対象追従、締切例外、次年度先行、履歴、通知結果、設定、性能の相互整合を確認。Web/PWAのみ。実装・CI・受入・配備を区別。

## 4. 対象範囲・対象外
合成環境での業務E2E、PCスマホ/PWA、性能再測定、独立レビュー。#3基盤、#5改善、各機能の実装は各Issue。

## 5. 利用者・シナリオ
成人本人、兄弟共同管理者、別居家庭、保護者兼コーチ、複数チーム運営者。A8人、B、80/300人、24/120開催回。

## 6. 画面・操作要件
開始→チーム名→氏名→共有→予定→閲覧/回答→運営人数・未回答連絡→繰返し/変更中止→年度・集計をPC/スマホで通す。ローディングの外見だけでなく操作可能時刻と件数を確認。

## 7. データ・API契約
#8の共通契約を用い、#7開催前後の対象、#9現在適格による過去本文閲覧、#10一回答、#14共有終了、#17配信結果、#30訂正と統計を共通ケースIDで照合。

## 8. 現行コード参考
- [vitest.config.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/vitest.config.ts)
- [src/lib/attendance-policy.test.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/attendance-policy.test.ts)
- [src/lib/grade-logic.test.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/grade-logic.test.ts)
- [src/lib/fetchers.test.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/fetchers.test.ts)
- [src/lib/push-notification.test.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/push-notification.test.ts)
- [src/lib/permissions.test.ts](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/efdeff88bdf1718d9eb1154ed523eea1ebe0c3db/src/lib/permissions.test.ts)

## 9. 先行Issue・依存
#3の試験設計を最初から利用。#8→#25/#14/#7→#18/#10→#9/#17/#30→#4/#5のすべての必要範囲完了後に統合受入。

## 10. 並行作業時の責務・競合
#37は統合シナリオと受入判定。各子は単体の修正を担当し、同じ共有データ/操作を別コードで複製しない。独立レビューの不合格は修正ownerに返す。

## 11. 受入条件
- [ ] チーム名のみ、氏名、成人自己・兄弟一括/個別・再招待・承認、P6自己終了/取消/相手承諾拒否のフロー。
- [ ] A8人 学年4/班4重複2：合算6/絞込2、回答4→5/未回答2→1/通知可能家庭1→0。全員閲覧・選手だけ回答、個人情報を別扱い。
- [ ] 3回公開、1回会場変更、再回答・中止・1件配送失敗再送、過去回答保持。次年度0人先行、4/1境界、手動学年進級、入退団追従と固定例外、締切追加/厳格。
- [ ] 加入前過去本文が閲覧可能でも過去分母・回答不変。P9明示訂正の履歴保持。
- [ ] 単一/兼任/複数チーム切替、日付/戻り/入力、320/390/768/1440・200%・キーボード、PWA接続復帰、失敗/同時操作。性能#3/#5再測定、未達・未確認を分離。

## 12. テスト・性能測定
共通合成データのみ。型・通常CI・合成ブラウザ業務試験・SQL/DB時間とHTTP比較・性能・PWAを再実行。実装済、CI成功、機能受入、性能受入を別列で記録。

## 13. 完了成果物
全13子の受入台帳、独立レビュー結果、固定SHAと再現手順、合成テスト/性能の一覧、未達/未検証、次工程の承認事項。

## 14. 例外・非目標
旧利用者/移行/互換/iOS検証、実本番負荷/操作/外部通知/追加費用なし。CI合格のみを製品完成としない。

---
## 固定仕様・再編台帳
- [最終仕様書（固定コミット）](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)
- [ドキュメント専用Draft PR #38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38)（未マージ）
- [旧Issue本文保全](https://github.com/shougayaki-1/attendance-record-hbrsc/blob/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final/08-original-issues-archive.md)

