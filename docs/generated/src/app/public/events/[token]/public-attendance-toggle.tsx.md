```markdown
---
source_hash: d7e99e48587f6f2a8d206bedf9f7d41a
---

# public-attendance-toggle.tsx の解説

## 1. 概要
このコンポーネントは、イベント参加者が自分の出欠状況（出席、遅刻、早退、欠席）と備考を入力・変更するためのUIを提供します。ユーザーの選択は即座に画面に反映され、サーバーとの通信も非同期で行われます。

## 2. 設計意図と役割
このコンポーネントは、イベント主催者が参加者の出欠状況を把握するための公開インターフェースの一部として機能します。
**設計意図:**
- **インタラクティブな出欠確認:** 参加者が直感的に出欠を選択できるUIを提供します。
- **オプティミスティックUI:** ユーザーの操作に対して即座にUIを更新し、サーバー通信中に遅延を感じさせないようにします。
- **クライアントサイドでの状態管理:** Reactの`useState`と`useOptimistic`フックを活用し、UIの状態を効率的に管理します。
- **サーバーアクションとの連携:** Next.jsのサーバーアクション(`updateAttendanceByToken`)を利用して、安全かつ効率的にバックエンドと通信します。

**役割:**
- **UIコンポーネント:** `ToggleGroup`と`Textarea`を用いて、出欠選択と備考入力のUIを構築します。
- **状態管理:** 参加者の現在の出欠状況 (`currentStatus`) と、UIに表示されている一時的な状態 (`optimisticStatus`) を管理します。
- **非同期通信:** ユーザーの操作に応じて、出欠状況と備考をバックエンドに非同期で送信し、結果をトースト通知でユーザーに伝えます。

**技術スタック:**
- **React:** コンポーネントベースのUI構築フレームワーク。
- **Next.js (App Router):** `use client`ディレクティブにより、クライアントコンポーネントとして動作。サーバーアクションとの連携。
- **Tailwind CSS:** UIのスタイリング。`cn`ユーティリティによるクラス名の結合。
- **shadcn/ui:** `ToggleGroup`, `ToggleGroupItem`, `Textarea`といったUIコンポーネントを提供。
- **Lucide React:** アイコン (`CheckCircle2`, `XCircle`, `Clock`, `LogOut`) の提供。
- **Sonner:** トースト通知によるユーザーフィードバック。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[Component Mount] --> B{Initialize State};
    B --> C[Set initialStatus and initialNote];
    C --> D[Render ToggleGroup and Textarea];

    D -- User clicks ToggleItem --> E{handleValueChange};
    E --> F{Check if newStatus is different};
    F -- Yes --> G[startTransition: setOptimisticStatus];
    G --> H[Update UI optimistically];
    H --> I[Call updateAttendanceByToken];
    I -- Success --> J[setCurrentStatus];
    J --> K[Show Success Toast];
    I -- Error --> L[Log Error];
    L --> M[Show Error Toast];

    D -- User finishes typing in Textarea --> N{handleNoteBlur};
    N --> O{Check if note has changed};
    O -- Yes --> P[Call updateAttendanceByToken];
    P -- Success --> Q[Show Success Toast];
    P -- Error --> R[Show Error Toast];

    style E fill:#f9f,stroke:#333,stroke-width:2px
    style N fill:#f9f,stroke:#333,stroke-width:2px
    style I fill:#ccf,stroke:#333,stroke-width:2px
    style P fill:#ccf,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント
- **`PublicAttendanceToggle` (React Component):**
    - **役割:** イベント参加者向けの出欠状況と備考を入力・更新するためのUIコンポーネント。
    - **Props:**
        - `token` (string): イベントを識別するためのトークン。
        - `memberId` (string): 参加者を識別するためのID。
        - `initialStatus` (string): 初期出欠状況 (例: 'PRESENT', 'ABSENT', 'UNDECIDED')。
        - `initialNote` (string): 初期の備考。
    - **State:**
        - `note` (string): 現在入力されている備考の内容。`initialNote`で初期化。
        - `currentStatus` (string): サーバーに保存されている最新の出欠状況。`initialStatus`で初期化。
        - `optimisticStatus` (string): UIに現在表示されている出欠状況。`useOptimistic`により、ユーザー操作に対して即座に更新される。
- **`handleValueChange` (async function):**
    - **役割:** `ToggleGroup`の選択肢が変更された際に呼び出される。出欠状況のオプティミスティック更新とサーバーへの保存処理を行う。
    - **引数:** `value` (string): 新しく選択された出欠状況の値。
    - **処理:**
        1. 新しいステータス (`nextStatus`) を決定。
        2. `optimisticStatus`が既に新しいステータスと同じ場合は処理をスキップ。
        3. `startTransition`内で`setOptimisticStatus`を呼び出し、UIを即座に更新。
        4. `updateAttendanceByToken`を呼び出し、バックエンドに実際の出欠状況を保存。
        5. 保存成功時、`currentStatus`を更新し、成功トーストを表示。
        6. 保存失敗時、エラーログを出力し、エラートーストを表示。
- **`handleNoteBlur` (async function):**
    - **役割:** `Textarea`からフォーカスが外れた際に呼び出される。備考の変更をサーバーに保存する。
    - **処理:**
        1. `note`が`initialNote`と同じ場合は処理をスキップ。
        2. `updateAttendanceByToken`を呼び出し、現在の`optimisticStatus`と更新された`note`をバックエンドに保存。
        3. 保存成功時、成功トーストを表示。
        4. 保存失敗時、エラートーストを表示。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル:**
    - このコンポーネント自体は直接Supabaseテーブルを参照していませんが、`updateAttendanceByToken`サーバーアクションが`attendances`テーブル（またはそれに類するテーブル）を更新するものと推測されます。
- **インポートしている主要ライブラリ:**
    - `react`: `useState`, `useOptimistic`, `startTransition`
    - `@/actions/public-actions`: `updateAttendanceByToken` (サーバーアクション)
    - `@/components/ui/toggle-group`: `ToggleGroup`, `ToggleGroupItem`
    - `@/components/ui/textarea`: `Textarea`
    - `lucide-react`: `CheckCircle2`, `XCircle`, `Clock`, `LogOut` (アイコン)
    - `@/lib/utils`: `cn` (クラス名結合ユーティリティ)
    - `sonner`: `toast` (トースト通知)
    - `@/lib/constants`: `ATTENDANCE_STATUS` (出欠ステータスの定数)
- **依存している環境変数:**
    - 直接的な環境変数の依存はありませんが、`updateAttendanceByToken`サーバーアクションがデータベース接続などの環境変数を内部で利用している可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **セキュリティ:**
    - **サーバーアクションの利用:** `updateAttendanceByToken`のようなサーバーアクションを使用することで、APIルートを直接公開することなく、APIリクエストを安全に処理できます。これにより、CSRF攻撃や不正なリクエストに対する防御が強化されます。
    - **トークンベースの認証/認可:** `token`パラメータを利用して、特定のイベントに関連するデータのみを操作できるように設計されていると推測されます。サーバーサイドでの厳密なトークン検証が重要です。
    - **入力バリデーション:** `note`フィールドは`Textarea`ですが、サーバーアクション側で最大文字数や不正な文字のチェックなどのバリデーションを実施することが推奨されます。
- **パフォーマンス:**
    - **オプティミスティックUI:** `useOptimistic`と`startTransition`を使用することで、ユーザー操作に対するUIの応答性を高めています。これにより、サーバー通信の完了を待たずにユーザー体験が向上します。
    - **非同期処理:** サーバーアクションは非同期で実行されるため、UIのブロックを防ぎます。
    - **不要な再レンダリングの回避:** `handleValueChange`と`handleNoteBlur`内で、状態が変更されていない場合は早期リターンすることで、不要なサーバーアクションの呼び出しやUIの再レンダリングを防いでいます。
    - **`className`の結合:** `cn`ユーティリティを使用してクラス名を効率的に結合しており、スタイリングのパフォーマンスに寄与します。
```