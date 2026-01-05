```markdown
---
source_hash: 2829dde25935575bebe0efe9418cf285
---

# attendance-toggle.tsx の解説

## 1. 概要
このコンポーネントは、イベント参加者の出欠状況（出席、遅刻、早退、欠席）を切り替えるためのUIを提供します。出欠ステータスに加え、備考欄に詳細情報を入力・保存できます。

## 2. 設計意図と役割
イベント管理システムにおいて、参加者の出欠状況をリアルタイムかつ直感的に管理するためにこのコンポーネントは設計されました。Next.js App Router環境下で、サーバーアクション (`updateAttendance`) を利用して非同期にデータを更新します。UIはRadix UIの`ToggleGroup`と`ToggleGroupItem`、および`textarea`コンポーネントを基盤としており、Tailwind CSSによるスタイリングが施されています。`useOptimistic`フックを使用することで、サーバーへの更新中もUIの即時性を高めています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[AttendanceToggle コンポーネント] --> B{props: eventId, memberId, initialStatus, initialNote};
    B --> C[state: note, currentStatus];
    C --> D[useOptimistic: optimisticStatus];
    D --> E{handleValueChange(value: string)};
    E --> F[setOptimisticStatus(newStatus)];
    F --> G{startTransition};
    G --> H[updateAttendance(eventId, memberId, nextStatus, note)];
    H -- 成功 --> I[setCurrentStatus(nextStatus)];
    H -- 成功 --> J[router.refresh()];
    H -- 失敗 --> K[toast.error];
    H -- 失敗 --> J;
    D --> L{handleNoteBlur()};
    L --> M[updateAttendance(eventId, memberId, optimisticStatus, note)];
    M -- 成功 --> N[toast.success];
    M -- 成功 --> J;
    M -- 失敗 --> O[toast.error];
    E -- value === optimisticStatus --> P[return];
    L -- note === initialNote --> P;
    I --> Q[ToggleGroup value={optimisticStatus}];
    C --> R[Textarea value={note}];
```

## 4. 主要な関数・コンポーネント
- **AttendanceToggle**:
    - **役割**: イベント参加者の出欠ステータスと備考を管理・更新するReactコンポーネント。
    - **props**:
        - `eventId`: string - 対象イベントのID。
        - `memberId`: string - 出欠情報を更新するメンバーのID。
        - `initialStatus`: string - 初期出欠ステータス (例: 'PRESENT', 'ABSENT')。
        - `initialNote`: string - 初期備考欄のテキスト。
    - **hooks**:
        - `useState`: `note` (備考欄の入力値), `currentStatus` (実際の出欠ステータス)。
        - `useOptimistic`: `optimisticStatus` (UI上での一時的な出欠ステータス)。
        - `useRouter`: `router` (ページリフレッシュ用)。
    - **functions**:
        - `handleValueChange(value: string)`:
            - **役割**: ToggleGroupの選択値が変更された際のハンドラ。オプティミスティック更新を実行し、サーバーアクションを呼び出す。
            - **入力**: `value` (新しく選択されたステータス文字列)。
            - **出力**: なし。非同期で状態更新とサーバー通信を行う。
        - `handleNoteBlur()`:
            - **役割**: 備考欄からフォーカスが外れた際のハンドラ。変更があった場合にサーバーアクションを呼び出し、備考を保存する。
            - **入力**: なし (state `note` および `optimisticStatus` を参照)。
            - **出力**: なし。非同期でサーバー通信を行う。

- **ToggleGroup**:
    - **役割**: 出欠ステータスを選択するためのトグルグループUI。
    - **props**:
        - `type`: "single" - 一度に一つのオプションのみ選択可能。
        - `value`: `optimisticStatus` - 現在選択されている値。
        - `onValueChange`: `handleValueChange` - 値変更時のコールバック。

- **ToggleGroupItem**:
    - **役割**: 個々の出欠ステータス（出席、遅刻、早退、欠席）を表すトグルボタン。
    - **props**:
        - `value`: ATTENDANCE_STATUS.* - 各ステータスを表す値。
        - `className`: Tailin CSSクラス - スタイリングおよび`data-[state=on]`による状態別スタイル。

- **Textarea**:
    - **役割**: 出欠に関する詳細な備考を入力するためのテキストエリア。
    - **props**:
        - `placeholder`: string - 入力欄のプレースホルダーテキスト。
        - `value`: `note` - 現在の入力値。
        - `onChange`: `(e) => setNote(e.target.value)` - 入力変更時のハンドラ。
        - `onBlur`: `handleNoteBlur` - フォーカスアウト時のハンドラ。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: 直接的なテーブル操作は行わず、`@/actions/family-actions`内のサーバーアクションを経由して間接的に利用される。詳細は`family-actions.ts`を参照。
- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useOptimistic`, `startTransition`
    - `next/navigation`: `useRouter`
    - `@/components/ui/toggle-group`: `ToggleGroup`, `ToggleGroupItem` (Radix UIベース)
    - `@/components/ui/textarea`: `Textarea` (Radix UIベース)
    - `lucide-react`: アイコンコンポーネント (`CheckCircle2`, `XCircle`, `Clock`, `LogOut`)
    - `sonner`: `toast` (通知表示用)
    - `@/lib/utils`: `cn` (Tailwind CSSクラス結合用)
    - `@/lib/constants`: `ATTENDANCE_STATUS` (出欠ステータスの定数定義)
- **依存している環境変数**: なし。

## 6. セキュリティ・パフォーマンス上の注意点
- **サーバーアクションの実行**: `updateAttendance`はサーバーアクションであり、POSTリクエストとして実行されます。サニタイズやバリデーションはサーバー側で行われるべきです（`family-actions.ts`で確認）。
- **オプティミスティックUI**: `useOptimistic`により、ユーザーはサーバーの応答を待たずにUIの変更を確認できます。これにより、ユーザーエクスペリエンスが向上します。
- **`startTransition`**: 状態更新をトランジションとしてマークすることで、UIの応答性を維持し、重い更新がブラウザをブロックするのを防ぎます。
- **`router.refresh()`**: サーバーアクション実行後に`router.refresh()`を呼び出すことで、サーバーコンポーネントからのデータを再取得し、UIを最新の状態に保ちます。これは、データベースの変更が反映されない場合のデバッグポイントになり得ます。
- **エラーハンドリング**: `try...catch`ブロックでサーバーアクションの実行を囲み、エラー発生時には`toast.error`でユーザーに通知しています。
- **重複更新の防止**: `handleValueChange`内で、選択されたステータスが既にオプティミスティックステータスと同じであれば、サーバーアクションの実行をスキップしています。同様に`handleNoteBlur`でも、変更がない場合はスキップしています。