---
source_hash: 833a0b2c59a781eca725c2886d1d1389
---

# src/utils/supabase/server.ts の解説

## 1. 概要
Next.jsのサーバーサイド環境（Server Components, Server Actions, Route Handlers）でSupabaseを利用するためのクライアント生成ユーティリティです。ブラウザのクッキーを介して認証状態を管理し、型安全なデータベース操作を可能にします。

## 2. 設計意図と役割
- **認証状態の同期**: `@supabase/ssr`ライブラリを使用し、Next.jsのクッキー管理機構とSupabaseの認証セッションを統合します。これにより、サーバー側でもログインユーザーに基づいたデータ取得が可能になります。
- **型安全性の担保**: 自動生成された`Database`型を適用することで、クエリ結果や挿入データに対してTypeScriptの型補完と静的チェックを提供します。
- **SSR/RSCへの最適化**: Server Componentsではクッキーの書き込みが制限されているというNext.jsの仕様を考慮し、エラーを安全にハンドリングする実装になっています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[呼び出し元: Server Component / Action] --> B{createClient 実行}
    B --> C[next/headers から cookies() を取得]
    C --> D[createServerClient の初期化]
    D --> E[クッキー操作の定義]
    E --> F[getAll: クッキーの読み取り]
    E --> G[setAll: クッキーの書き込み試行]
    G --> H{Server Component か?}
    H -- Yes --> I[try-catch でエラーを無視]
    H -- No: Actions/Route --> J[クッキーを更新]
    D --> K[TypedSupabaseClient としてキャスト]
    K --> L[クライアントを返却]
```

## 4. 主要な関数・コンポーネント
- **`TypedSupabaseClient` (型定義)**
    - **役割**: `SupabaseClient`にプロジェクト固有の`Database`型を結合した型エイリアスです。
- **`createClient()`**
    - **役割**: サーバーサイド専用のSupabaseクライアントを生成します。
    - **入力**: なし（環境変数とリクエストクッキーを内部で使用）。
    - **出力**: `Promise<TypedSupabaseClient>`。
    - **特記事項**: `as unknown as TypedSupabaseClient` を使用してキャストしています。これは `@supabase/ssr` と `@supabase/supabase-js` のバージョン間の型定義の不整合を解消し、利用側にクリーンな型を提供するための意図的な設計です。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `Database`型（`@/types/supabase`）に定義されている全テーブル。
- **インポートしている主要ライブラリ**:
    - `@supabase/ssr`: サーバーサイドでのクライアント生成用。
    - `next/headers`: Next.jsのクッキー操作用。
    - `@supabase/supabase-js`: 基本的な型定義。
- **依存している環境変数**:
    - `NEXT_PUBLIC_SUPABASE_URL`: SupabaseプロジェクトのURL。
    - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabaseの匿名公開キー（Anon Key）。

## 6. セキュリティ・パフォーマンス上の注意点
- **Row Level Security (RLS)**: このクライアントはユーザーのクッキー（アクセストークン）を使用するため、Supabase側でRLSが適切に設定されていることがセキュリティの前提となります。
- **Cookie操作の制限**: `setAll` メソッド内の `try-catch` ブロックは非常に重要です。Next.jsの仕様上、**Server Components内ではクッキーの設定（書き込み）ができません。** このエラーを無視することで、データの読み取り専用コンポーネントでのクラッシュを防いでいます。
- **環境変数の検証**: `!`（Non-null assertion operator）を使用しているため、環境変数が未設定の場合は実行時にエラーが発生します。デプロイ前に必ず環境変数が設定されているか確認してください。
- **Singletonではない**: `createClient` は呼び出すたびに新しいインスタンスを生成します。Server Componentsのライフサイクル内では適切にキャッシュされますが、不要な呼び出しを避ける設計が推奨されます。