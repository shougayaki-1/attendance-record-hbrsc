# 第2波: 合成予定・回答の共通ローカル保存

固定仕様: [最終設計](https://github.com/shougayaki-1/attendance-record-hbrsc/tree/5f78c7404febadc6797a0c5b253930028179e3ea/docs/attendance-web-final)。
対象 #7 #10 #18（正式受入未完）。#8 / #25 / #30 / #14 / #4 の共通 fixture と同じ型を使用。

## 接続契約

- `src/features/attendance-preview/events/persisted.ts` の `eventWorkspaceCommand(store, expectedRevision, command)` と `applyEventWorkspaceCommand(state, command)` が下書き・公開（単発/繰返し）・変更・回答・中止・訂正・時刻進行の共通入口。
- `refreshWorkspaceTargets(state, nextRoster, at)` は同じ commit 内で名簿と未来対象・開催時確定を返す。確定後の名簿変更は開催済みの名前/分類/対象/回答へ遡及しない。
- `workspaceEventView(state, occurrenceId, accountId, operating)` は固定合成文脈の表示投影（実認証・認可ではない）。過去本文の現在適格性と開催時回答対象は別。固定選抜の元条件は `publishedTargetRule` で保持。回答保存は参加者×開催回一つ。`ResponseCounts` は単一モデルから計算し、独立した S01 read-model との件数を比較。
- 参加者に紐づく家族・通知操作は別入口。予定記録/回答/履歴の正本を duplicated state として持たせない。#30訂正で reason と actorLabel を記録し、旧回答履歴を残す。
- `OccurrenceEditor`, `EventAnswerRow` に任意の `onDirtyChange` を追加。共通UIはこの callback と保存結果を使って未保存の遷移を扱う。下書き保存完了時は親が確定結果を確認し解除する。
- 旧単独 `scripts/attendance-events-preview` はメモリ内の比較用のため保存機構の実証には使用しない。共通workspaceのローカルシェルを実際の合成保存・再訪に使用（担当 #8 / #4 の実装）。

## 合成検証

```
./node_modules/.bin/vitest run src/features/attendance-preview/events/model.test.ts src/features/attendance-preview/events/persisted.test.ts
./node_modules/.bin/tsc --noEmit
```

旧14＋新12＝26件 PASS。氏名10人の合成名簿を共通 `createWorkspaceStore` に登録、予定下書きを保存、同一保存媒体から別インスタンスを再生成して公開・本人回答を保存、再生成後に独立 read model で対象10・回答済1・未回答9・参加予定1を確認。確認結果不明時は保存成功を返さず、reload 後に同じ回答1件を読戻す。確定済み同一回答は既存revisionで操作しても二重加算・書込み無し。グループ絞込と和、閲覧のみ、未来追従/固定、定員、締切後新規、未来年度0人→追加、開催確定・訂正の理由/操作者、繰返し・回別変更と中止、加入後の過去本文適格性を横断試験。

保存媒体は隔離合成のローカルストアに限定。実際のDB永続化、実アカウント、実認証、実通知、実権限、iOS、本番接続、実パフォーマンス、製品としての正式受入を意味しない。
