```markdown
---
source_hash: 5ceaea7017d80cbbcb4602e4ad8f3e41
---

# public-attendance-row.tsx の解説

## 1. 概要
このコンポーネントは、イベント参加者の出欠情報をテーブルの1行として表示します。
個々の参加者の名前、所属、出欠ステータス、および備考を分かりやすく提示します。
参加者のステータスに応じて、視覚的に異なるバッジが表示されます。

## 2. 設計意図と役割
このコンポーネントは、クライアントサイドで実行されるReactコンポーネントとして、イベント参加者の出欠状況を動的に表示する役割を担います。`use client` ディレクティブにより、ブラウザ環境でのインタラクティブなレンダリングが可能です。
`TableCell` コンポーネントを直接利用することで、親コンポーネント（おそらくテーブルコンポーネント）の構造に依存しつつ、柔軟に表示内容をカスタマイズできるように設計されています。
`OptimizedAvatar` やUIライブラリ（`Badge`, `TableCell`）を活用し、リッチで統一感のあるUIを実現しています。また、`getGradeLabel` 関数をインポートし、学年表示ロジックを外部化することで、コードの責務分離と再利用性を高めています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[PublicAttendanceRow Component] --> B{Props Received};
    B --> C[member: PublicMember];
    B --> D[status: string];
    B --> E[note: string | null];
    B --> F[fMonth: number];
    B --> G[fDay: number];
    B --> H[gradeConfig: GradeConfig[]];

    C --> C1[name];
    C --> C2[avatar_url];
    C --> C3[graduation_year];
    C --> C4[teams.category];
    C --> C5[role];

    D --> I{Render Badge based on status};
    I --> J[ATTENDANCE_STATUS.PRESENT];
    I --> K[ATTENDANCE_STATUS.ABSENT];
    I --> L[ATTENDANCE_STATUS.LATE];
    I --> M[ATTENDANCE_STATUS.EARLY_LEAVE];
    I --> N[Default (Unanswered)];

    C --> O{Determine Display Name/Role};
    C4 --> P{Is TEAM_CATEGORY.SCHOOL?};
    P -- Yes --> Q{Is role 'general'?};
    Q -- No --> R[Display "スタッフ"];
    Q -- Yes --> S[Call getGradeLabel(graduation_year, gradeConfig, fMonth, fDay)];
    P -- No --> T[Display "一般"];

    O --> U[Display Name & Role/Grade];

    E --> V{Render Note if exists};
    V --> W[MessageSquare Icon];
    V --> X[Note Text];

    style A fill:#f9f,stroke:#333,stroke-width:2px
    style I fill:#ccf,stroke:#333,stroke-width:2px
    style O fill:#ccf,stroke:#333,stroke-width:2px
    style V fill:#cfc,stroke:#333,stroke-width:2px
```

## 4. 主要な関数・コンポーネント
- **`PublicAttendanceRow`**:
    - **役割**: イベント参加者一人分の出欠情報をテーブルのセルとしてレンダリングする。
    - **入力**:
        - `member`: 参加者の詳細情報 (`PublicMember` 型)
        - `status`: 参加者の出欠ステータス (文字列)
        - `note`: 参加者への備考 (文字列またはnull)
        - `fMonth`: 年度の月 (数値)
        - `fDay`: 年度の日の値 (数値)
        - `gradeConfig`: 学年表示のための設定情報 (`GradeConfig[]`)
    - **出力**: JSX要素（`TableCell` の集合）
- **`renderBadge`**:
    - **役割**: `status` プロパティの値に基づいて、適切な出欠ステータスを示すバッジを生成する。
    - **入力**: `status` (文字列)
    - **出力**: `Badge` コンポーネント（`Badge` 型）
- **`OptimizedAvatar`**:
    - **役割**: 参加者のアバター画像を効率的に表示する。
    - **入力**: `src` (アバター画像のURL), `fallback` (アバターがない場合のフォールバック文字)
    - **出力**: `<img>` 要素または代替表示
- **`Badge`**:
    - **役割**: ステータスやカテゴリーを示すラベルを表示するUIコンポーネント。
    - **入力**: `variant`, `className`, `children` (表示内容)
    - **出力**: `<span>` 要素

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**: 明示的な言及はないが、`PublicMember` 型の定義から、`users` や `teams` といったテーブルから取得されるデータを想定。
- **インポートしている主要ライブラリ**:
    - `react`: コンポーネントベースのUI構築
    - `next/components/optimized-avatar`: 画像最適化アバターコンポーネント
    - `components/ui/badge`: UIライブラリのバッジコンポーネント
    - `components/ui/table`: UIライブラリのテーブルセルコンポーネント
    - `lucide-react`: アイコンライブラリ (`MessageSquare`)
    - `@/lib/grade-logic`: 学年表示ロジック (`getGradeLabel`, `GradeConfig`)
    - `@/lib/constants`: 定数定義 (`ATTENDANCE_STATUS`, `TEAM_CATEGORY`)
- **依存している環境変数**: 明示的な依存関係はない。

## 6. セキュリティ・パフォーマンス上の注意点
- **パフォーマンス**:
    - `OptimizedAvatar` を使用している点は、画像表示のパフォーマンス最適化に寄与しています。
    - `TableCell` を直接使用しているため、親コンポーネントでのテーブルのレンダリングパフォーマンスに依存します。
    - レンダリングロジックはクライアントサイドで行われるため、初期ロード時のJavaScriptバンドルサイズと実行時間には注意が必要です。
- **セキュリティ**:
    - ユーザー入力（`note` など）が直接表示される可能性がある場合、XSS攻撃を防ぐためのサニタイズ処理が別途必要になる場合があります。ただし、このコンポーネント自体は単に表示しているだけなので、データ取得元のセキュリティ対策が重要です。
    - `member.teams?.category` や `member.role` のようなプロパティへのアクセスは、データがundefinedである可能性を考慮した安全なアクセス（Optional Chaining `?.`）がなされており、`null` や `undefined` によるランタイムエラーを防いでいます。
    - `getGradeLabel` 関数がどのように学年を計算しているか、そのロジックに脆弱性がないか（例: 不正な`graduation_year`や`gradeConfig`による予期せぬ結果）は、`grade-logic.ts` の実装に依存します。
```