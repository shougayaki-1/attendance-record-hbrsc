```markdown
---
source_hash: 05fb41c62c37fc951093944f349325ea
---

# MemberClaimSheetButton.tsx の解説

## 1. 概要
このコンポーネントは、チームメンバー向けの招待シート（PDF）を生成・ダウンロードするためのボタンを提供します。
PINコードが紐づいているメンバーのみに表示され、クリックするとPDFが生成されます。
PDFには、チーム名、メンバー名、招待コード、およびオンボーディングURLが含まれます。

## 2. 設計意図と役割
このコンポーネントは、新規メンバーがチームに参加する際のオンボーディングプロセスを円滑にするために存在します。
特に、招待コードやPINコードなどの認証情報を視覚的に伝え、物理的な形式で共有できるようにすることを目的としています。
`react-dom` のClient Componentsとして実装されており、ブラウザ上でのインタラクションとPDF生成処理を担当します。
`lucide-react` によるアイコン表示、`sonner` によるトースト通知、`@/lib/pdf-generator` によるPDF生成機能を利用しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[MemberClaimSheetButton コンポーネント] --> B{PINコードの有無};
    B -- NULL --> C[ボタン非表示 (nullを返す)];
    B -- 有 --> D[ボタン表示];
    D --> E[onClick イベントハンドラ];
    E --> F[isGenerating state を true に設定];
    E --> G[handleGenerate 関数実行];
    G --> H[PINパラメータ付きURL生成];
    G --> I[PDF生成 (generateInvitationPdf)];
    I --> J[PDF保存 (doc.save)];
    I --> K[成功トースト表示];
    G --> L[エラー発生時];
    L --> M[エラーコンソール出力];
    L --> N[エラー・トースト表示];
    G --> O[finally];
    O --> P[isGenerating state を false に設定];
```

## 4. 主要な関数・コンポーネント

- **`MemberClaimSheetButton` (React Function Component)**:
    - **役割**: メンバー招待シート（PDF）の生成・ダウンロードボタンを表示・管理する。
    - **Props**:
        - `teamName`: string - 所属チーム名。
        - `memberName`: string - メンバー名。
        - `claimCode`: string - メンバー固有の招待コード。
        - `pin`: string | null - メンバーのPINコード。`null` の場合はボタンが表示されない。
        - `className`: string | undefined - ボタンに適用する追加のCSSクラス。
    - **State**:
        - `isGenerating`: boolean - PDF生成中かどうかを示すフラグ。

- **`handleGenerate` (async function)**:
    - **役割**: PDF生成処理を本体。
    - **処理**:
        1. `isGenerating` を `true` に設定。
        2. 現在のページのオリジンとURLパラメータ（`claimCode`, `pin`）からオンボーディングURLを構築。
        3. `generateInvitationPdf` 関数を呼び出し、PDFドキュメントを生成。
        4. 生成されたPDFを `invite_${memberName}.pdf` というファイル名で保存。
        5. 成功/失敗に応じてトースト通知を表示。
        6. `isGenerating` を `false` に設定。
    - **例外処理**: PDF生成中にエラーが発生した場合、コンソールに出力し、エラー用トーストを表示。

- **`Button` (from "@/components/ui/button")**:
    - **役割**: クリック可能なボタンUIを提供。
    - **Props**: `variant`, `size`, `onClick`, `disabled`, `title`, `className` を利用。

- **`Printer` (from "lucide-react")**:
    - **役割**: PDF印刷のアイコンを表示。

- **`Loader2` (from "lucide-react")**:
    - **役割**: PDF生成中にローディングスピナーを表示。

- **`toast` (from "sonner")**:
    - **役割**: ユーザーへのフィードバック（成功・エラーメッセージ）をトースト形式で表示。

- **`generateInvitationPdf` (from "@/lib/pdf-generator")**:
    - **役割**: 指定されたデータに基づいてPDFドキュメントを生成するライブラリ関数。

## 5. データモデル・依存関係

- **利用しているSupabaseテーブル**: 直接的な利用はありませんが、`claimCode` や `pin` はSupabaseなどのバックエンドから取得されるデータと想定されます。
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築。
    - `react-dom`: Client Componentsの提供。
    - `lucide-react`: アイコンコンポーネント（`Printer`, `Loader2`）。
    - `sonner`: トースト通知ライブラリ。
    - `@/components/ui/button`: UIボタンコンポーネント。
    - `@/lib/pdf-generator`: PDF生成ロジックをカプセル化したユーティリティ。
- **依存している環境変数**:
    - `window.location.origin`: 現在のページのオリジンを取得するために使用。

## 6. セキュリティ・パフォーマンス上の注意点

- **PINコードの必須性**: `if (!pin) return null;` の条件により、PINコードが存在しない（＝未連携または既に処理済みの）メンバーにはボタンが表示されません。これにより、意図しない招待シートの生成を防ぎます。
- **URLパラメータの扱い**: 生成されるURLに `claimCode` と `pin` を埋め込みます。これらの情報は機微な情報となりうるため、URLを直接共有する際の注意が必要です。
- **PDF生成のパフォーマンス**: `generateInvitationPdf` の実装によっては、PDF生成に時間がかかる可能性があります。`isGenerating` フラグとローディングスピナー表示により、ユーザーエクスペリエンスを向上させています。大量のメンバーに対する一括生成などは、別途検討が必要になる場合があります。
- **クライアントサイドでのPDF生成**: PDF生成処理はクライアントサイドで行われるため、ブラウザのパフォーマンスに依存します。複雑なPDFや大量のデータを扱う場合は、サーバーサイドでの生成を検討することも視野に入れます。
- **`e.stopPropagation()`**: ボタンのクリックイベントで `stopPropagation()` を使用しています。これは、親要素に伝播するイベントハンドラ（例えば、リストアイテムのクリックイベントなど）を意図せず発火させないために重要です。
```