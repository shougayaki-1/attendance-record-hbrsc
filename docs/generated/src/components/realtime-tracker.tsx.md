はい、承知いたしました。優秀なテクニカルライター兼ソフトウェアアーキテクトとして、ご提示いただいた `src/components/realtime-tracker.tsx` ファイルの開発ドキュメントをMarkdown形式で作成します。人間が理解しやすく、かつAIが仕様を把握しやすい構成を意識します。

---
source_hash: 8f902a3dbf19139331ee46c722526e20
---

# src/components/realtime-tracker.tsx の解説

## 1. 概要
このコンポーネントは、Supabaseのリアルタイム機能を利用して、データベースの変更を検知し、アプリケーションの状態を更新します。これにより、ユーザーは最新の情報に即座にアクセスできます。特に、新しいお知らせの通知機能も提供します。

## 2. 設計意図と役割
本コンポーネントは、Next.jsのクライアントサイドレンダリング環境において、リアルタイムなデータ更新と通知を実現するためのものです。SupabaseのPostgres Changes機能を利用することで、データベースへの変更をプッシュ通知として受け取り、UIの即時反映やユーザーへの情報提供を行います。
- **アーキテクチャ上の役割**: アプリケーション全体のデータ同期と、ユーザーへのリアルタイムな情報伝達ハブとしての役割を担います。
- **技術スタック**:
    - **Next.js**: クライアントコンポーネント(`"use client";`)として利用し、`useRouter`によるルーティング制御を行います。
    - **Supabase**: リアルタイム機能 (`channel`, `on`, `subscribe`, `removeChannel`) および認証 (`auth.getUser`)、クライアント生成 (`createClient`) に使用します。
    - **Sonner**: 新しいお知らせの通知 (`toast.info`) に使用します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[RealtimeTracker コンポーネントマウント] --> B{useEffect 実行};
    B --> C[Supabaseクライアント初期化];
    C --> D[認証ユーザーID取得];
    D --> E[Supabaseチャンネル作成: 'app-db-changes'];
    E --> F[postgres_changes リスナー登録: 'attendances'];
    F -- 変更検知 --> G[router.refresh()];
    E --> H[postgres_changes リスナー登録: 'events'];
    H -- 変更検知 --> G;
    E --> I[postgres_changes リスナー登録: 'announcements' (INSERT)];
    I -- INSERT検知 --> J{payload.new.created_by !== currentUserId?};
    J -- True --> K[toast.info("新しいお知らせが届きました")];
    K --> L[router.push(`/information/${payload.new.id}`)];
    J -- False --> G;
    I -- INSERT検知 --> G;
    E --> M[チャンネル購読開始];
    M --> N[クリーンアップ関数登録: channel削除];
    G --> O[コンポーネントレンダリング (null)];
```

## 4. 主要な関数・コンポーネント
- **`RealtimeTracker`**:
    - **役割**: Supabaseのリアルタイムリスナーを設定し、データベース変更に応じてUIを更新したり、通知を表示したりするクライアントコンポーネント。
    - **入出力**:
        - **入力**: なし (内部で`useRouter`, `createClient`, `useState`を使用)
        - **出力**: `null` (UI要素はレンダリングしない)

- **`useEffect`**:
    - **役割**: コンポーネントのマウント時にSupabaseのリアルタイムリスナーを設定し、アンマウント時にクリーンアップを行います。
    - **入出力**:
        - **依存配列**: `router`, `supabase`, `currentUserId`
        - **コールバック**:
            - ユーザーIDの取得 (`supabase.auth.getUser`)
            - リアルタイムチャンネルの購読 (`supabase.channel().on().subscribe()`)
            - クリーンアップ関数 (`supabase.removeChannel`)

- **`useState<string | null>(null)` (`currentUserId`)**:
    - **役割**: 現在ログインしているユーザーのIDを保持します。これは、自分自身が作成したお知らせを通知対象から除外するために使用されます。
    - **入出力**:
        - **初期値**: `null`
        - **更新**: `setCurrentUserId` によって、`supabase.auth.getUser()` の結果から設定されます。

- **`useRouter()`**:
    - **役割**: Next.jsのルーティング機能を提供し、ページのリフレッシュ (`router.refresh()`) やナビゲーション (`router.push()`) を可能にします。

- **`createClient()`**:
    - **役割**: Supabaseクライアントインスタンスを作成します。

- **`toast.info()`**:
    - **役割**: Sonnerライブラリを用いて、ユーザーに通知を表示します。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `public.attendances`: 変更を検知し、`router.refresh()` をトリガーします。
    - `public.events`: 変更を検知し、`router.refresh()` をトリガーします。
    - `public.announcements`: `INSERT` イベントを検知し、新しいお知らせの通知とページ遷移を行います。このテーブルには、`id` (通知リンク用) と `created_by` (通知対象判定用) カラムが存在することを前提としています。
- **インポートしている主要ライブラリ**:
    - `react`: `useEffect`, `useState`
    - `next/navigation`: `useRouter`
    - `@supabase/supabase-js`: `createClient` (※`@supabase/ssr` から `createClient` がインポートされていると仮定。実際のパスはプロジェクト構成に依存)
    - `sonner`: `toast`
- **依存している環境変数**:
    - Supabaseクライアントの初期化に必要な環境変数 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` など) は、`createClient` 関数内で参照されると想定されます。

## 6. セキュリティ・パフォーマンス上の注意点
- **RLS (Row Level Security)**: SupabaseのRLSが適切に設定されていることが、データの機密性を保つ上で不可欠です。このコンポーネント自体は、SupabaseのRLS設定に依存して動作します。
- **パフォーマンス**:
    - `router.refresh()` は、サーバーコンポーネントも再取得するため、頻繁な変更があるテーブルで多用するとパフォーマンスに影響を与える可能性があります。必要最低限のテーブルのみを監視するように設計することが推奨されます。
    - `announcements` テーブルの `created_by` カラムによる判定は、DBスキーマに依存しています。もし `created_by` が存在しない場合、またはより複雑な条件で通知を制御したい場合は、`Profiles` テーブルとのJOINや、より高度なロジックが必要になります。
    - チャンネルの購読は、リソースを消費します。不要になった場合は、`removeChannel` によって適切に解除されることが重要です。
- **通知の重複**: `announcements` テーブルの `INSERT` イベントにおいて、`currentUserId` と `payload.new.created_by` の比較により、自分自身の投稿に対する通知は抑制されます。しかし、ネットワーク遅延や競合状態によっては、予期せぬ挙動が発生する可能性もゼロではありません。
- **クライアントサイド依存**: このコンポーネントは `"use client";` ディレクティブが付与されており、クライアントサイドでのみ動作します。サーバーサイドレンダリング (SSR) や静的サイト生成 (SSG) のコンテキストでは、このコンポーネントは実行されません。