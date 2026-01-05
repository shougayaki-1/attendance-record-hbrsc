source_hash: 44870222b71e3697cfb378f2783d05e8
---

# src/app/events/actions.ts の解説

## 1. 概要
このファイルは、アプリケーションにおけるイベント関連のサーバーサイドアクションを定義しています。具体的には、イベントの参加確認ステータス更新、イベント自体の削除、およびイベント情報の編集といった、データの永続化とキャッシュ更新に関わる操作を担当します。

## 2. 設計意図と役割
`src/app/events/actions.ts` は、Next.js の Server Actions 機能を利用して、クライアントサイドからのリクエストを安全かつ効率的にサーバーサイドで処理するためのモジュールです。
主な設計意図は以下の通りです。

*   **サーバーサイドでのデータ操作の集約**: データベース（Supabase）への直接的なアクセスと、それに伴うキャッシュの無効化（revalidatePath）やナビゲーション（redirect）といった、サーバーサイドで実行すべきロジックを一元管理します。
*   **セキュリティの向上**: クライアントサイドのコードから直接データベース操作を行うのではなく、Server Actions を介することで、APIキーなどの機密情報を直接公開することなく、安全にサーバーサイドの処理を実行できるようにします。
*   **Next.js のApp Routerとの連携**: `revalidatePath` や `redirect` を利用することで、Next.js のApp Router のルーティングとキャッシュ戦略に沿った、効率的なUI更新を実現します。
*   **技術スタック**:
    *   **Next.js Server Actions**: サーバーサイドロジックをクライアントコンポーネントから直接呼び出すためのフレームワーク機能。
    *   **Supabase**: データベース、認証、ストレージなどのバックエンドサービスを提供。
    *   **Next.js Cache API (`revalidatePath`)**: 指定されたパスのキャッシュを無効化し、最新のデータを表示させるための機能。
    *   **Next.js Navigation API (`redirect`)**: ページ遷移を制御するための機能。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[クライアントからのServer Action呼び出し] --> B{アクション選択};
    B -- toggleVerification --> C[Supabase: attendancesテーブル更新 (is_verified)];
    B -- deleteEvent --> D[Supabase: eventsテーブル削除];
    B -- updateEvent --> E[Supabase: eventsテーブル更新];

    C --> F[revalidatePath('/events/[id]')];
    D --> G[revalidatePath('/events')];
    D --> H[revalidatePath('/')];
    D --> I[redirect('/events')];

    E --> J[revalidatePath('/events/[eventId]')];
    E --> K[revalidatePath('/events')];
    E --> L[revalidatePath('/')];

    F --> M[UI更新];
    G --> M;
    H --> M;
    J --> M;
    K --> M;
    L --> M;
    I --> M;

    subgraph サーバーサイド処理
        C
        D
        E
        F
        G
        H
        J
        K
        L
    end
```

## 4. 主要な関数・コンポーネント
- **`toggleVerification(attendanceId: string, currentStatus: boolean)`**:
    - **役割**: 特定の参加記録の「コーチによる確認」ステータスをトグル（反転）します。
    - **入出力**:
        - **入力**: `attendanceId` (string) - 更新対象の参加記録のID, `currentStatus` (boolean) - 現在の確認ステータス
        - **出力**: なし (エラー発生時は `Error` をスロー)
    - **副作用**:
        - Supabase の `attendances` テーブルの `is_verified` カラムを更新します。
        - `/events/[id]` パスに関連するページキャッシュを無効化します。

- **`deleteEvent(eventId: string)`**:
    - **役割**: 指定されたイベントを削除します。
    - **入出力**:
        - **入力**: `eventId` (string) - 削除対象のイベントID
        - **出力**: なし (エラー発生時は `Error` をスロー)
    - **副作用**:
        - Supabase の `events` テーブルから該当イベントを削除します。
        - `/events` および `/` (ダッシュボード) パスに関連するページキャッシュを無効化します。
        - `/events` ページにリダイレクトします。

- **`updateEvent(formData: FormData)`**:
    - **役割**: フォームデータを受け取り、指定されたイベントの情報を更新します。
    - **入出力**:
        - **入力**: `formData` (FormData) - 更新するイベントの情報を含むフォームデータ。`id`, `title`, `eventType`, `location`, `locationUrl`, `description`, `startAt`, `endAt`, `scheduledAt` を含みます。
        - **出力**: なし (エラー発生時は `Error` をスロー)
    - **副作用**:
        - Supabase の `events` テーブルの該当イベント情報を更新します。
        - `/events/[eventId]`, `/events`, および `/` (ダッシュボード) パスに関連するページキャッシュを無効化します。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `attendances`: 参加記録のステータス（`is_verified`）を更新するために使用されます。
    - `events`: イベント自体の情報（`title`, `event_type`, `location`, `location_url`, `description`, `start_at`, `end_at`, `scheduled_at`）を更新または削除するために使用されます。

- **インポートしている主要ライブラリ**:
    - `next/cache` の `revalidatePath`: Next.js のキャッシュ管理機能。
    - `next/navigation` の `redirect`: Next.js のナビゲーション機能。
    - `@/utils/supabase/server` の `createClient`: Supabase クライアントをサーバーサイドで初期化するためのユーティリティ。

- **依存している環境変数**:
    - このファイル自体が直接環境変数を参照しているわけではありませんが、`createClient` 関数は Supabase の接続情報（`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` など）に依存していると考えられます。

## 6. セキュリティ・パフォーマンス上の注意点
- **CSRF対策**: Server Actions はデフォルトでCSRF保護が有効になっていますが、フォーム送信などを行う場合は、Next.jsの `CSRFToken` コンポーネントなどを利用して、明示的なCSRF対策を講じることが推奨されます。
- **入力値のバリデーション**: `updateEvent` 関数では、`formData.get()` で取得した値を直接使用しています。本番環境では、**全ての入力値に対して厳密なバリデーション（型チェック、フォーマットチェック、範囲チェックなど）を行うことが不可欠です**。これにより、不正なデータや悪意のある入力を防ぎ、データベースの整合性を保ちます。
- **エラーハンドリング**: 現在、エラー発生時に `throw new Error(...)` を行っています。クライアント側でこれらのエラーを適切にハンドリングし、ユーザーに分かりやすいフィードバックを提供する実装が必要です。例えば、`try...catch` ブロックで囲み、エラーメッセージを返すなどの対応が考えられます。
- **パフォーマンス (キャッシュ無効化)**: `revalidatePath` は、指定されたパスのキャッシュを無効化する強力な機能ですが、乱用するとパフォーマンスに影響を与える可能性があります。更新が必要な箇所に限定して使用することが重要です。`updateEvent` では、変更されたイベント詳細ページ (`/events/[eventId]`)、イベント一覧ページ (`/events`)、およびトップページ (`/`) を無効化しており、これは一般的なユースケースとして妥当ですが、アプリケーションの規模や要件に応じて最適化を検討してください。
- **Supabase RLS (Row Level Security)**: Supabase の RLS が適切に設定されていることを前提としています。これらのアクションが、権限のないユーザーによって悪用されないように、Supabase 側で厳格なアクセス制御が実施されていることを確認してください。