---
source_hash: 0f3ab53d643bcba7ad21271c5551c19b
---

# src/middleware.ts の解説

## 1. 概要
このファイルは、Next.jsのアプリケーション全体に対する「門番（ミドルウェア）」の役割を果たします。ユーザーがページにアクセスするたびに実行され、ログイン状態（セッション）が有効かどうかを確認し、必要に応じて自動的に情報を更新します。

## 2. 設計意図と役割
- **認証状態の持続性 (Auth Persistence):** Supabase Authを使用したSSR（サーバーサイドレンダリング）において、クライアントのCookieとSupabase側のセッションを同期させ続けるために不可欠なコンポーネントです。
- **アーキテクチャ上の位置付け:** ブラウザとアプリケーション（App Router）の間に位置し、リクエストがページコンポーネントに到達する前に実行されます。
- **効率的なフィルタリング:** 全てのリクエストに対して認証チェックを行うのではなく、画像やスタイルシートなどの静的ファイルを除外することで、パフォーマンスの低下を防いでいます。

## 3. ロジックフロー / 構造図 (Mermaid)
ミドルウェアがリクエストを処理し、セッションを更新してレスポンスを返すまでの流れです。

```mermaid
sequenceDiagram
    participant Browser as ブラウザ
    participant Middleware as middleware.ts
    participant Supabase as updateSession (utils)
    participant App as ページ/API (Next.js)

    Browser->>Middleware: HTTPリクエスト送信
    Note over Middleware: config.matcher によるパス判定
    
    alt マッチするパス（ページ等）
        Middleware->>Supabase: updateSession(request) を呼び出し
        Supabase->>Supabase: Cookieからセッション確認・更新
        Supabase-->>Middleware: セッション更新済みレスポンス
        Middleware->>App: 次の処理へ
    else 除外対象パス（静的ファイル等）
        Middleware->>App: セッション処理をスキップして直接アクセス
    end
    
    App-->>Browser: レスポンス返却
```

## 4. 主要な関数・コンポーネント
- **`middleware(request: NextRequest)`**: 
    - **役割**: Next.jsのリクエストをインターセプトし、Supabaseのセッション更新処理（`updateSession`）を非同期で実行します。
    - **入力**: `NextRequest` オブジェクト。
    - **出力**: セッション情報が更新された `NextResponse`（またはリダイレクト指示）。
- **`config.matcher` (オブジェクト)**:
    - **役割**: ミドルウェアを適用するパスを正規表現で定義します。
    - **設定内容**: 
        - `_next/static`, `_next/image`, `favicon.ico` などのNext.js内部ファイルをバイパス。
        - `sw.js`, `custom-sw.js` などのService Worker関連ファイルを除外。
        - 画像ファイル（svg, png, jpg 等）を除外。
        - **重要**: ルート（`/`）を含むすべてのページパスを対象とし、具体的なリダイレクト制御は内部の `updateSession` に委ねています。

## 5. データモデル・依存関係
- **インポートしている主要ライブラリ**:
    - `next/server`: Next.js標準のサーバーリクエスト/レスポンス型定義。
    - `@/utils/supabase/middleware`: Supabase Authのセッション更新ロジックをカプセル化したユーティリティ（実体は `createServerClient` 等を利用）。
- **依存している環境変数**:
    - 直接的な記述はありませんが、`updateSession` 内部で `NEXT_PUBLIC_SUPABASE_URL` および `NEXT_PUBLIC_SUPABASE_ANON_KEY` が使用されます。

## 6. セキュリティ・パフォーマンス上の注意点
- **Service Workerの除外**: `custom-sw.js` や `sw.js` を除外リストに含めています。これは、Service Workerのスクリプト取得時に認証ミドルウェアが干渉し、PWAの挙動やキャッシュ戦略に予期せぬ影響を与えるのを防ぐためです。
- **パフォーマンス**: このコードは Edge Runtime または Node.js Runtime で全てのリクエストに対して実行されるため、`updateSession` 内で重い処理を行わないよう注意が必要です。
- **セキュリティ**: 
    - セッションの更新をこのミドルウェアで行うことで、認証が必要なページでの「セッション切れ」による不整合を防ぎます。
    - RLS（Row Level Security）が有効な場合、ここで正しくセッションが復元されることが、DBアクセスの認可に直結します。