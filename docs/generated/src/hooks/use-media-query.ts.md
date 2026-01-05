```markdown
---
source_hash: 1765f8c46dbc73f3246dc45a7fb9a782
---

# use-media-query.ts の解説

## 1. 概要
このフックは、指定されたCSSメディアクエリが現在のブラウザ環境に合致するかどうかをReactコンポーネント内で簡単に利用できるようにします。これにより、画面サイズやデバイス特性に応じた動的なUI表示を実装できます。

## 2. 設計意図と役割
Webアプリケーションでは、レスポンシブデザインを実現するために、画面サイズやデバイスの特性に応じた表示切り替えが不可欠です。`useMediaQuery` フックは、ネイティブの`window.matchMedia` APIをReactのStateとLifecycle管理（`useState`と`useEffect`）にラップすることで、これらのメディアクエリの状態を宣言的にコンポーネント内で扱えるようにします。これにより、JavaScript側から容易にメディアクエリの変更を検知し、UIの動的な更新が可能になります。React Server Components (RSC) 環境下での初期レンダリング時の挙動も考慮し、クライアントサイドでのみメディアクエリの評価を行うように設計されています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[useMediaQuery Hook] --> B{Query String Input};
    B --> C[useState(false) Initial Matches];
    C --> D[useEffect Hook];
    D --> E{Client-side Rendering?};
    E -- Yes --> F[window.matchMedia(query) Evaluate];
    F --> G[setMatches(media.matches) Initial State Update];
    G --> H[Add Event Listener 'change'];
    H --> I{Media Query Matches?};
    I -- True --> J[setMatches(true)];
    I -- False --> K[setMatches(false)];
    J --> L[Component Rerender];
    K --> L;
    D --> M[Cleanup: Remove Event Listener on Unmount];
    E -- No --> N[SSR: Return Initial Matches (false)];
    N --> O[Client-side Hydration: useEffect Triggers];

    style E fill:#f9f,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント
- **`useMediaQuery(query: string)`**:
    - **役割**: 指定されたCSSメディアクエリ (`query`) が現在のブラウザ環境に合致するかどうかを追跡するカスタムReactフック。
    - **入力**:
        - `query`: `string` - チェックしたいCSSメディアクエリ文字列 (例: `"(min-width: 768px)"`)。
    - **出力**: `boolean` - メディアクエリが合致する場合は `true`、合致しない場合は `false` を返します。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: なし
- **インポートしている主要ライブラリ**:
    - `react`: `useState`, `useEffect`
- **依存している環境変数**: なし

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - メディアクエリの評価はクライアントサイドでのみ行われます。Server-Side Rendering (SSR) 環境では、初期レンダリング時に `false` が返され、クライアントサイドでのハイドレーション後に正確な値が設定されます。これにより、SSR時の不整合を防ぎつつ、クライアント側で迅速にUIを更新できます。
    - イベントリスナーの追加・削除は `useEffect` のクリーンアップ関数で行われるため、メモリリークのリスクはありません。
    - 変更検知はネイティブの `window.matchMedia` APIに依存しており、効率的です。
- **セキュリティ**:
    - このフック自体は直接的なセキュリティリスクを導入しません。メディアクエリの文字列 (`query`) が外部からの入力で動的に生成される場合は、XSS攻撃に繋がる可能性がないか、入力値のサニタイズやバリデーションを別途検討してください。
```