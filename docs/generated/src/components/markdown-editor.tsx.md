```markdown
---
source_hash: 0174b00e58c3ef99a5631de2495ecb42
---

# markdown-editor.tsx の解説

## 1. 概要
このコンポーネントは、Markdown記法でのテキスト入力をサポートするエディタです。
太字、見出し、リスト、リンクといった基本的なMarkdownフォーマットをボタン一つで挿入できます。
リッチテキスト編集の簡易的な体験を提供します。

## 2. 設計意図と役割
ユーザーがMarkdown記法を意識することなく、リッチなテキストコンテンツを作成できるようにするために設計されました。
Webアプリケーションにおけるコンテンツ作成機能の一部として、UI/UXの向上を担います。
**技術スタック**:
- **React**: UIコンポーネントとして利用
- **Next.js (App Router)**: `use client` ディレクティブによりクライアントコンポーネントとして動作
- **shadcn/ui**: UIコンポーネント（Button, Textarea）として利用し、デザインの一貫性を保つ
- **Lucide React**: アイコン表示に利用

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[MarkdownEditor Component] --> B{User Interaction};
    B --> C{Button Clicked};
    C -- Insert Text --> D[insertText Function];
    D --> E[Update Textarea Value];
    E --> F[Trigger onChange Event];
    B -- Text Input --> G[Textarea Component];
    G --> H[Propagate value and onChange];
    D -- Focus and Selection --> I[Textarea DOM Manipulation];

    subgraph Editor Logic
        D
        E
        F
        I
    end
```

## 4. 主要な関数・コンポーネント
- **`MarkdownEditor` (React Component)**:
    - **役割**: Markdown編集UI全体をレンダリングし、ユーザー操作を処理します。
    - **Props**:
        - `value` (string): エディタの現在のテキスト値。
        - `onChange` ((e: React.ChangeEvent<HTMLTextAreaElement>) => void): テキスト値が変更された際に呼び出されるコールバック関数。
        - `name` (string, optional): Textarea要素のname属性。
        - `placeholder` (string, optional): Textarea要素のplaceholder属性。
        - `className` (string, optional): Textarea要素に適用されるCSSクラス。
    - **内部フック**:
        - `useRef<HTMLTextAreaElement>(null)`: Textarea DOM要素への参照を取得するために使用。
    - **内部関数**:
        - **`insertText` (before: string, after: string = "")**:
            - **役割**: 指定された文字列を、選択範囲の前後に挿入します。選択範囲がない場合はカーソル位置に挿入します。Markdownフォーマットの挿入ロジックを担います。
            - **引数**:
                - `before` (string): 選択範囲の前、またはカーソル位置の前に挿入する文字列。
                - `after` (string, optional, default=""): 選択範囲の後、またはカーソル位置の後に挿入する文字列。
            - **処理**:
                1. Textarea DOM要素の参照を取得。
                2. 現在の選択範囲の開始位置 (`selectionStart`) と終了位置 (`selectionEnd`) を取得。
                3. 選択されているテキストを取得。
                4. 新しいテキスト (`newText`) を生成（`before` + `selection` + `after`）。
                5. Reactの `onChange` イベントを模倣した擬似イベントオブジェクトを作成し、`onChange` prop を呼び出す。
                6. `setTimeout` を使用して、DOMの更新後にカーソル位置を調整し、Textareaにフォーカスを戻す。
- **`Button` (shadcn/ui Component)**:
    - **役割**: 各Markdownフォーマット挿入ボタンを表示します。
    - **Props**: `type`, `variant`, `size`, `className`, `onClick`, `title` など。
    - **`onClick` Handler**: `insertText` 関数を適切な引数（例: `**`、`# `、`- `、`[` `](url)`) で呼び出します。
- **`Textarea` (shadcn/ui Component)**:
    - **役割**: Markdownテキストの入力フィールドを提供します。
    - **Props**: `ref`, `name`, `value`, `onChange`, `placeholder`, `className` など。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: なし
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの基盤
    - `lucide-react`: アイコン提供
    - `@/components/ui/button`: shadcn/uiのButtonコンポーネント
    - `@/components/ui/textarea`: shadcn/uiのTextareaコンポーネント
- **依存している環境変数**: なし

## 6. セキュリティ・パフォーマンス上の注意点
- **セキュリティ**:
    - このコンポーネント自体に直接的なセキュリティリスクはありません。
    - ただし、このエディタで入力されたMarkdownコンテンツをレンダリングする際には、XSS攻撃を防ぐために適切なサニタイズ処理（例: `DOMPurify`ライブラリの使用）が必須です。
- **パフォーマンス**:
    - `insertText` 関数内で `setTimeout` を使用してカーソル位置を調整していますが、これはDOMの更新完了後に実行するための一般的な手法です。大量のテキスト操作がない限り、パフォーマンスへの影響は軽微です。
    - Textareaの `onChange` イベントは、ユーザーが入力するたびに発生します。親コンポーネントでこの `onChange` をどのように処理するか（例: デバウンス処理）によって、パフォーマンスに影響が出る可能性があります。
```