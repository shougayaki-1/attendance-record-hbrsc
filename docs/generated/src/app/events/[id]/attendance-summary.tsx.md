```markdown
---
source_hash: d5013768c9f3f4c10b678400a8e14db6
---

# src/app/events/[id]/attendance-summary.tsx の解説

## 1. 概要
このコンポーネントは、特定のイベントの出欠状況の概要を表示し、管理者権限を持つユーザーに対して未回答者へのリマインダー送信機能を提供します。
イベントの参加人数と出席者数を表示し、必要に応じてプッシュ通知を送信できます。

## 2. 設計意図と役割
このコンポーネントは、イベント参加者の出欠状況を一覧で把握しやすくするとともに、イベント運営を効率化するための「リマインダー送信」というアクションを担います。
`client component` として実装されており、`useState` を用いてリマインダー送信中のローディング状態を管理し、ユーザー体験の向上を図っています。
UIコンポーネントには shadcn/ui を、状態管理と通知には `sonner` を利用しており、モダンなReactアプリケーション開発のベストプラクティスに沿った実装となっています。
また、`permissions.ts` で定義されたロールベースのアクセス制御 (`hasRole`) を用いて、リマインダー送信機能の利用権限を管理しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[AttendanceSummary Component] --> B{User Role Check};
    B -- Manager --> C[Display Reminder Button];
    B -- Other --> D[Hide Reminder Button];
    C --> E{Click Reminder Button};
    E --> F[Confirm Reminder];
    F -- Yes --> G[Set isReminding to true];
    G --> H[Call sendAttendanceReminder API];
    H --> I{API Response};
    I -- Success --> J[Show Success Toast];
    I -- Error --> K[Show Error Toast];
    I -- Exception --> L[Show Generic Error Toast];
    J --> M[Set isReminding to false];
    K --> M;
    L --> M;
```

## 4. 主要な関数・コンポーネント
- **AttendanceSummary**:
    - **役割**: イベントの出欠状況のサマリー表示と、未回答者へのリマインダー送信機能を提供するReactコンポーネント。
    - **Props**:
        - `eventId`: string - 対象イベントのID。
        - `totalMembers`: number - イベントの総参加予定メンバー数。
        - `attendances`: Attendance[] - 各メンバーの出欠ステータス情報。
        - `userRole`: Role - 現在ログインしているユーザーのロール。
    - **State**:
        - `isReminding`: boolean - リマインダー送信中かどうかを示すフラグ。
- **handleReminder**:
    - **役割**: リマインダー送信ボタンがクリックされた際に実行される非同期関数。
    - **処理**:
        1. ユーザーに確認ダイアログを表示。
        2. 確認が取れた場合、`isReminding` を `true` に設定。
        3. `sendAttendanceReminder` APIアクションを呼び出し。
        4. APIレスポンスに応じて、成功またはエラーのトースト通知を表示。
        5. `isReminding` を `false` にリセット。
    - **Error Handling**: `try...catch` ブロックでAPI呼び出し時の例外を捕捉し、エラーメッセージを表示。
- **canRemind**:
    - **役割**: 現在のユーザーがリマインダー送信機能を使用できるかどうかを判定するブール値。
    - **ロジック**: `hasRole(userRole, ROLES.MANAGER)` により、ユーザーロールが `MANAGER` であるかをチェック。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `attendances`: イベントへの出欠ステータスを記録するテーブル。`status` カラムが `ATTENDANCE_STATUS` の値を持つ。
- **インポートしている主要ライブラリ**:
    - `react`: `useState`
    - `lucide-react`: `Loader2`, `BellRing` (アイコンコンポーネント)
    - `@/components/ui/button`: shadcn/ui の Button コンポーネント。
    - `@/actions/event-actions`: `sendAttendanceReminder` (サーバーアクション)。
    - `sonner`: `toast` (通知ライブラリ)。
    - `path/to/permissions`: `Role`, `hasRole` (ロールベースアクセス制御)。
    - `path/to/constants`: `ROLES`, `ATTENDANCE_STATUS` (定数)。
    - `path/to/types/app`: `Attendance` (型定義)。
- **依存している環境変数**:
    - なし (直接参照される環境変数はコード中に見当たらない)。

## 6. セキュリティ・パフォーマンス上の注意点
- **アクセス制御**: リマインダー送信機能は `ROLES.MANAGER` にのみ許可されています (`hasRole` 関数によるチェック)。これにより、権限のないユーザーが誤ってリマインダーを送信することを防ぎます。
- **API呼び出しの安全性**: `sendAttendanceReminder` サーバーアクション内で、イベントIDのバリデーションや、リマインダー送信対象者の選定ロジックが適切に実装されていることが前提となります。サーバーサイドでの厳密なバリデーションと認可チェックが重要です。
- **パフォーマンス**: `presentCount` の算出は `attendances` 配列をフィルタリングするのみであり、`attendances` のデータ量が多くない限りパフォーマンスへの影響は軽微です。ただし、非常に多数のメンバーがいる場合は、サーバーサイドで集計済みの数値をpropsとして渡すなどの最適化を検討する余地があります。
- **UI/UX**: リマインダー送信中はボタンが無効化され、ローディングスピナーが表示されるため、ユーザーは操作の状況を把握できます。確認ダイアログ (`confirm`) は、誤操作防止に役立ちます。
```