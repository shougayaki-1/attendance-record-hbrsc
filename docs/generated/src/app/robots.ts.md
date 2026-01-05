```markdown
---
source_hash: d513822de4490a2ee4285e86101e326a
---

# src/app/robots.ts の解説

## 1. 概要
このファイルは、検索エンジンのクローラーに対して、ウェブサイトのどの部分をクロールし、どの部分をクロールしないかを指示するための設定を定義します。これにより、サイトのインデックス作成を適切に管理し、意図しないコンテンツが検索結果に表示されるのを防ぎます。

## 2. 設計意図と役割
`robots.ts` は、Next.js の App Router 環境において、`robots.txt` ファイルの動的な生成を担います。検索エンジン最適化 (SEO) の観点から、公開すべきではない API エンドポイントや、ユーザー認証が必要な内部ページなどが検索エンジンにインデックスされないように制御することが主な役割です。`process.env.NEXT_PUBLIC_BASE_URL` を使用することで、デプロイ環境に応じた `sitemap.xml` のパスを柔軟に設定できるようになっています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[robots.ts ファイル実行] --> B{環境変数 NEXT_PUBLIC_BASE_URL 取得};
    B -- 取得成功 --> C[baseUrl 変数に設定];
    B -- 取得失敗 --> D[デフォルト URL https://attendance-app.com を設定];
    C --> E[robots ルール定義];
    D --> E;
    E --> F[sitemap URL 設定];
    F --> G[MetadataRoute.Robots オブジェクト返却];
```

## 4. 主要な関数・コンポーネント
- **robots**: `MetadataRoute.Robots` 型を返す関数。検索エンジンクローラーへの指示を定義します。
    - **入**: なし
    - **出**:
        ```typescript
        {
            rules: {
                userAgent: string; // クローラーを指定 ('*'は全クローラー)
                allow: string[];   // クロールを許可するパス
                disallow: string[]; // クロールを禁止するパス
            };
            sitemap: string;       // sitemap.xml のURL
        }
        ```

## 5. データモデル・依存関係
- **利用している Supabase テーブル**: なし
- **インポートしている主要ライブラリ**:
    - `next/metadata`: Next.js のメタデータ関連型定義を提供します。
- **依存している環境変数**:
    - `NEXT_PUBLIC_BASE_URL`: アプリケーションのベースURL。`sitemap.xml` のパス設定に使用されます。

## 6. セキュリティ・パフォーマンス上の注意点
- **セキュリティ**: `/api/` 以下のパスを `disallow` に指定することで、API エンドポイントが公開されるのを防ぎます。また、`/teams/`, `/profile/` などの機密性の高いパスも同様に制限しています。
- **パフォーマンス**: `robots.txt` は検索エンジンが最初に取得するファイルの一つであり、その生成が遅延するとクロール全体に影響を与える可能性があります。このファイルは静的な設定のみを行うため、パフォーマンスへの影響は軽微です。ただし、`NEXT_PUBLIC_BASE_URL` の取得に失敗した場合のデフォルト値設定は、予期せぬURLでの `sitemap.xml` 生成を防ぐために重要です。
```