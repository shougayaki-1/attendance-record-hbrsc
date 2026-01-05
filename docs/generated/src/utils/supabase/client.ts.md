---
source_hash: 4731d1fb733e2b2c40a08941f859d95d
---

# src/utils/supabase/client.ts の解説

## 1. 概要
このファイルは、Next.jsのクライアントコンポーネント（ブラウザ側）でSupabaseを操作するためのクライアントインスタンスを作成するユーティリティです。
型定義（TypeScript）を適用した状態でSupabaseのAPIにアクセスできるようにし、セキュアな通信を初期化します。

## 2. 設計意図と役割
- **ブラウザ環境への最適化**: `@supabase/ssr` パッケージを使用し、Next.jsのクライアントサイドで適切にCookieを扱いながら認証状態を維持する設計になっています。
- **型安全性の確保**: `Database` 型をジェネリックとして渡すことで、テーブル名やカラム名のタイポをビルド時に検出し、開発効率と品質を向上させます。
- **カプセル化**: 環境変数の読み込みや初期化ロジックを一箇所にまとめることで、プロジェクト内のどこからでも `createClient()` を呼び出すだけで統一された設定のクライアントを取得できます。

## 3. ロジックフロー / 構造図 (Mermaid)
このユーティリティがブラウザで初期化され、Supabaseとの通信を準備するまでの流れを以下に示します。

```mermaid
flowchart TD
    A[createClient の呼び出し] --> B{環境変数の取得}
    B -->|URL / Anon Key| C[createBrowserClient を実行]
    C --> D[Database型の適用]
    D --> E[SupabaseClient インスタンスの返却]
    
    subgraph Browser Context
    C
    D
    end
```

## 4. 主要な関数・コンポーネント
- **名前**: `createClient()`
  - **役割**: ブラウザ用 Supabase クライアントの生成。
  - **入力**: なし（内部で環境変数を参照）。
  - **出力**: `SupabaseClient<Database>` インスタンス。
  - **補足**: `as unknown as SupabaseClient<Database>` を使用して、SSR用クライアントの型と標準クライアントの型の不整合を解消し、利用側で型補完がフルに効くように調整されています。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
  - 特定のテーブルには依存せず、プロジェクト全体の `Database` スキーマ定義（`@/types/supabase`）に依存します。
- **インポートしている主要ライブラリ**:
  - `@supabase/ssr`: SSR環境（Next.js）向けブラウザクライアント生成ライブラリ。
  - `@supabase/supabase-js`: SupabaseのコアSDK。
- **依存している環境変数**:
  - `NEXT_PUBLIC_SUPABASE_URL`: Supabase プロジェクトのエンドポイントURL。
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: ブラウザ公開可能なAPIキー（Anon Key）。

## 6. セキュリティ・パフォーマンス上の注意点
- **Row Level Security (RLS)**: このクライアントで使用する `ANON_KEY` はブラウザに露出するため、必ずSupabase側で **RLS (行レベルセキュリティ)** を有効にし、ユーザーごとのアクセス権限を適切に設定してください。
- **環境変数のプレフィックス**: `NEXT_PUBLIC_` プレフィックスが付いているため、ビルド時にブラウザへ公開されます。機密性の高い `SERVICE_ROLE_KEY` などはここには絶対に記述しないでください。
- **使用場所の限定**: この関数は「クライアントコンポーネント」または「ブラウザで実行される関数」でのみ使用してください。サーバーコンポーネントやAPIルートでは、別途サーバー用の設定（`server.ts` 等）を使用する必要があります。
- **シングルトン・パフォーマンス**: 通常、Next.jsのクライアントサイドでは内部的に管理されますが、頻繁な再生成を避けるため、コンポーネントの外で定義するか、適切なライフサイクル内で管理することが推奨されます。