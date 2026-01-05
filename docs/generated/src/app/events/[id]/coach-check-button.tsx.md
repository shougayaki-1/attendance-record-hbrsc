```markdown
---
source_hash: edcf080fde6f466e67f8981c6036a201
---

# coach-check-button.tsx の解説

## 1. 概要
このコンポーネントは、イベント参加者の確認状態をコーチがトグルするためのボタンです。
ユーザー体験を向上させるため、サーバー通信中も即座にUIが更新されるオプティミスティックUIを採用しています。
確認状態の変更はサーバーアクションを通じて行われ、失敗時にはエラー通知が表示されます。

## 2. 設計意図と役割
このコンポーネントは、イベント管理システムにおけるコーチ向けのインタラクティブなUI要素として機能します。
`useOptimistic` フックを活用することで、ユーザーはサーバーの応答を待たずにボタンの視覚的な変化を確認でき、操作の応答性を高めています。
`next/navigation` の `useRouter` と `router.refresh()` を利用して、データ更新後のページリフレッシュを確実に行い、状態の整合性を保つ役割も担っています。
`@/actions/event-actions` の `toggleVerification` 関数と連携し、サーバーサイドでの永続的な状態変更を行います。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[CoachCheckButton コンポーネント] --> B{State: currentVerified, optimisticVerified};
    B --> C{Button Clicked};
    C -- Disabled? --> D[Ignore];
    C -- Not Disabled --> E{Calculate newState};
    E --> F[startTransition: setOptimisticVerified(newState)];
    F --> G[Server Action: toggleVerification(attendanceId, optimisticVerified)];
    G -- Success --> H[setCurrentVerified(newState)];
    G -- Success --> I[router.refresh()];
    G -- Failure --> J[console.error(e)];
    G -- Failure --> K[toast.error()];
    G -- Failure --> L[router.refresh()];
    H --> M[UI Update];
    I --> M;
    L --> M;
```

## 4. 主要な関数・コンポーネント
- **`CoachCheckButton`**:
    - **役割**: イベント参加者の確認状態をトグルするボタンUIを提供し、オプティミスティックUIとサーバーアクションの連携を管理する。
    - **Props**:
        - `attendanceId`: 確認状態を管理する参加者ID (string)
        - `initialVerified`: 初期確認状態 (boolean)
        - `disabled`: ボタンの操作を無効にするか (boolean)
    - **Returns**: `Button` コンポーネント

- **`useState(initialVerified)`**:
    - **役割**: サーバーとの通信が完了した後の、確定した確認状態を保持する。
    - **出力**: `currentVerified` (boolean)

- **`useOptimistic(currentVerified, (state, newState: boolean) => newState)`**:
    - **役割**: サーバー通信中に、UI上の表示を一時的に更新するための状態を管理する。`newState` をそのまま状態に反映させる。
    - **出力**: `optimisticVerified` (boolean)

- **`useRouter()`**:
    - **役割**: Next.js のルーティング機能にアクセスし、ページのリフレッシュを行うために使用される。
    - **出力**: `router` オブジェクト

- **`startTransition(() => { setOptimisticVerified(newState); })`**:
    - **役割**: `optimisticVerified` の状態更新を、React のトランジション API でラップし、UI の応答性を維持しながら非同期で実行する。

- **`toggleVerification(attendanceId, optimisticVerified)`**:
    - **役割**: `@/actions/event-actions` に定義されているサーバーアクション。指定された `attendanceId` の確認状態を反転させる（または新しい状態に設定する）。
    - **引数**:
        - `attendanceId`: 操作対象の参加者ID (string)
        - `optimisticVerified`: 現在の（UI上の）確認状態。サーバー側はこの値の反転を期待する。 (boolean)

- **`toast.error(...)`**:
    - **役割**: `sonner` ライブラリを使用し、ユーザーにエラーメッセージを表示する。

- **`cn(...)`**:
    - **役割**: `clsx` ライブラリと Tailwind CSS を組み合わせたユーティリティ関数。条件に応じてクラス名を結合・適用する。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - 明示的にコード内には記述されていませんが、`toggleVerification` アクションが内部で参照していると推測されます。参加者の確認状態を保持するテーブル（例: `attendances` テーブルの `verified` カラム）が想定されます。

- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useOptimistic`, `startTransition`
    - `next/navigation`: `useRouter`
    - `@/actions/event-actions`: `toggleVerification` (サーバーアクション)
    - `@/components/ui/button`: `Button` (Radix UI / shadcn/ui コンポーネント)
    - `lucide-react`: `Check` (アイコンコンポーネント)
    - `@/lib/utils`: `cn` (クラス名結合ユーティリティ)
    - `sonner`: `toast` (通知コンポーネント)

- **依存している環境変数**:
    - コードからは直接参照されていませんが、サーバーアクション `toggleVerification` がSupabaseクライアントなどを利用している場合、Supabase関連の環境変数（`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` など）に依存する可能性があります。

## 6. セキュリティ・パフォーマンス上の注意点
- **セキュリティ**:
    - `toggleVerification` サーバーアクションにおいて、**認証と認可のチェック**が実装されていることが不可欠です。コーチのみがこのアクションを実行できる、かつ、対象のイベントに対する権限があることを確認する必要があります。
    - クライアントサイドでの `disabled` プロパティはUI上の操作を防ぐものですが、サーバーサイドでの不正なリクエストを防ぐものではありません。
- **パフォーマンス**:
    - **オプティミスティックUI**: サーバー通信中のUI遅延を隠蔽し、ユーザー体験を向上させています。
    - **`startTransition`**: UI更新をバックグラウンドで行い、メインスレッドのブロックを防ぎ、スクロールなどの他のUIインタラクションの応答性を維持します。
    - **`router.refresh()`**: サーバーアクション完了後のデータ整合性を確保するために、クライアントサイドのキャッシュを更新します。過度なリフレッシュはパフォーマンスに影響を与える可能性があるため、必要最小限に留めることが望ましいです。
    - **サーバーアクションの最適化**: `toggleVerification` アクション自体の処理速度も重要です。データベース操作が遅い場合、全体的な応答性に影響します。

---
```