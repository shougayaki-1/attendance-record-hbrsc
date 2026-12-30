# Attendance Web / PWA 正式引継ぎ入口

対象リポジトリは shougayaki-1/attendance-record-hbrsc。2026-12-30時点の設計基点は `a10b833d7775cfa631035349197c400fefbaabae`。第2次設計はオーナー承認済み。ここで承認された変更は文書・Issue・PR整理までであり、製品実装の開始指示ではない。

## 読む順番・正本

1. 本README。実装開始の別途指示が来たら最新mainと既存PRを確認する。
2. [固定仕様](../attendance-web-final/README.md) の01-product、03-ui、06-roadmap-acceptanceを先に、02-technical・04-performanceを対象業務に合わせて参照。固定仕様の実体は [#38](https://github.com/shougayaki-1/attendance-record-hbrsc/pull/38) の固定コミット `5f78c7404febadc6797a0c5b253930028179e3ea` からそのまま保全した。
3. [MASTER-DESIGN](MASTER-DESIGN.md)（第2次統合設計）。確定済み製品仕様を維持し、Web UIとナビの全面刷新・既存適合資産の再利用を具体化する。
4. [決定台帳](DECISION-REGISTER.md)、[実装順序](IMPLEMENTATION-ROADMAP.md)、[Issue対応](ISSUE-MAPPING.md)、[PR資産台帳](PR-ASSET-INVENTORY.md)。
5. [親Issue #2](https://github.com/shougayaki-1/attendance-record-hbrsc/issues/2) と担当する子Issue、[Codex開始プロンプト](CODEX-HANDOFF.md)。
6. 詳細別添は必要分だけ読む。[A](A-product-flows.md) 業務67、[B](B-screen-spec.md) 画面、[C](C-reuse-inventory.md) 資産171＋[補完120](C-remaining-inventory.md)、[D](D-data-contract.md) 契約、[E](E-user-permissions.md) 操作、[F](F-performance.md) 性能、[G](G-exception-matrix.md) 例外42、[H](H-material-system.md) Material、[I](I-retirement.md) 退役、[J](J-acceptance-plan.md) 23正式受入、[K](K-independent-review.md) 独立レビュー。
7. [基準](00-baseline.md)、[第1次監査](PHASE1-AUDIT.md)、[旧Issue原文](ORIGINAL-ISSUES.md) は証跡。旧版計画を新しい規範にしない。

優先関係は、オーナーの最終合意（固定仕様＋第2次統合設計の追加決定）→本README・DECISION-REGISTER・IMPLEMENTATION-ROADMAP→各Issue→専門別添。旧固定仕様05/07の作業手順・過去のIssue本文と旧基点の実装候補は保全資料であり、新しい担当・W0–W5・実装境界を上書きしない。固定仕様の正式受入23件と正式波の条件は継続する。衝突や未確定を独断で決めない。適合資産だけを選び、旧業務へのフォールバックを残さない。

現時点の正式受入0/23、部分証拠16/23。#54の先行公開・main接続を維持し、#39〜51の古い候補全体をマージしない。iOS対象外、旧データ移行不要、本番配備・不可逆操作・環境変更は別承認。正式なWeb再構築開始指示はオーナーがCodexへ別途出す。
