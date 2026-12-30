# 第2次全面調査の固定基準（2026-12-30 20:28 JST）

- Repository: shougayaki-1/attendance-record-hbrsc
- Latest main: a10b833d7775cfa631035349197c400fefbaabae（#54 merge）
- #54 head: 1f49be1b75638eb8c7eeb4cab608fecc49a831ab、Web CI 52735661559 success。Web298・隔離PostgreSQL18・型・Lint・ビルド成功の報告。先行本番とmainのWebファイルは一致するとのCodex報告。正式受入0/23。作成者本人限定。
- 最新Codexチャットでは正常稼働、Vercel日次上限のためmain SHA再配備は保留。本人承認済み12/31 20:10再配備予約あり。今回の設計担当は実行・変更・重複予約しない。
- 固定仕様 #38 Draft 5f78c7404febadc6797a0c5b253930028179e3ea。01-product, 02-technical, 03-ui, 04-performance, 05-issue-plan, 06-roadmap-acceptance, 08-original-issues-archive。文章の合意は正本とするが、Draftを製品統合済みとは厳密に区別する。
- Open Issue14：親 #2、子 #3,4,5,7,8,9,10,14,17,18,25,30,37。
- Open PR14：#38〜#51 全てDraft。PR台帳 open-prs.json を開いた固定時点。#39〜#44は初期候補、#45統合候補、#46〜#51は合成worktree候補基点。これらはmainでない。
- 第1次納品：Attendance_Web_UI_Rebuild_Audit_20261230.md（29 page定義、17 dialog/modal名ファイル、20 route handler、18主要問題）。今回の設計はその確認済み事実を再発明せず、実装への具体化を主目的とする。
- ユーザー明示の決定：WebのUI・ナビを全面再構築。適合する既存コード・新モデル・業務処理を再利用。旧データ移行不要、既存利用者なし、iOS対象外、Material寄り。全10担当の調査・設計のみ。実装、Issue、DB、本番を変更しない。実装開始は後日明示承認を待つ。
- 担当A〜F第1波。G〜J第2波。全6.2 Astra Max。10独立領域、合流時に親が重要証拠を確認し矛盾解消、独立レビュー。
