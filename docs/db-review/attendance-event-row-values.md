# 通常開催回の取得結果から画面・確定版への変換

基点 `b4270da`、main `5c79847`。レビュー用schemaを適用せず、正式製品で将来受け取る既知の通常業務値を `src/lib/attendance-next/event-row-values.ts` の関数で変換する。独立サービス、別DB、既存認証・アクセス制御の変更は含まない。

## 入力／出力

| 機能 | 入力の責務（供給元で完全取得済み） | 出力 |
|---|---|---|
| 現行の普通集計 | 指定開催回の明示された対象世代/現在状態、現在回答の対象世代/回答版、再回答待ち | `currentCountsFromRows` → `available`/ `unconfirmed` |
| 開催確定版 | 指定記録版の参加者別参照（target/history sequenceとanswer/history sequence）、対応する通常業務履歴 | `finalRecordFromRows` → 実際に選択された確定版、欠けた参照を最新値で補わない |
| 開催確定集計 | 同じ確定版の値 | `finalCountsFromRows` → 対象/有効回答/未回答/参加予定 |

新・旧の取得経路を混ぜない。入力 `provided` は用途に必要な関係が完全に供給済みであることを呼び出し側が示す。未取得/返却なし `not-loaded`/`unavailable` は明示した `unconfirmed`。取得済み空集合であることが確定している場合のみ0件。供給元が一部欠落しているのにprovidedと指示した場合の全数検知はこの変換関数の責務ではない。

## 既存レビューschemaとの対応

`docs/db-review/attendance-v2-core.sql` の occurrence_participant、target_membership_revision、response_current、response_history、response_again、occurrence_record_revision、record_participant に対応する一般のデータ値。物理接続を持たず、同一保持版の完全な値を受け取る型のみ。履歴の異なるsequenceで同じresponse revisionを保持できるようにし、世代の一致・一意性・明示履歴参照を確認する。最新名簿や現在回答を確定版の代替にしない。記録の出席予定は実際の参加実績ではない。

**正式データ契約の残り**：レビューDDLの普通本文/会場詳細/添付参照、共有備考、明示訂正の理由等の保存場所はまだ固定されていない。現在の `AnswerValue` が備考/時刻を受け取れることは、DBに保持先があるという意味ではない。用途に応じて取得された値を返す契約への正式接続・完全性の保証が前提。

書込そのもの、関連版の同時確定、結果照会などのトランザクション境界は統合データportの責務。純粋変換は成功書込を作り出さず、セットの不整合・未取得に対して確定した結果を返さない。API追加、実DB操作、RLS、認証/権限、実外部サービスの操作は対象外。

## 検証

純粋単体5ケース：旧確定版と訂正版の独立表示、同revisionでも異なる履歴sequence、未取得・提供済み空・欠落の区別、対象の新しい世代と旧回答の混在を集計しない、現在の対象数と再回答待ちの区別。正式製品データ接続はしていない。正式受入0/23。
