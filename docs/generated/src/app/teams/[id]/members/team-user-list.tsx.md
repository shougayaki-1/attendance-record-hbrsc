```markdown
---
source_hash: e5fa3664e960c73d6c8c61847c956adb
---

# team-user-list.tsx の解説

## 1. 概要
このコンポーネントは、特定のチームに所属するメンバーの一覧を表示します。
各メンバーのプロフィール、役割、招待状況などを視覚的に確認でき、必要に応じて権限変更などの操作も可能です。
未招待のメンバーには招待コードのコピー機能も提供します。

## 2. 設計意図と役割
`TeamUserList` コンポーネントは、チーム管理画面におけるメンバー表示と基本的な操作のインターフェースを提供する役割を担います。
Next.js App Router の `client component` として実装されており、動的なUI更新とクライアントサイドでのインタラクションを可能にしています。
UIフレームワークとして Tailwind CSS と Shadcn/ui を活用し、一貫性のあるデザインとアクセシブルなコンポーネントを提供しています。
`OptimizedAvatar` コンポーネントを導入することで、アバター画像の表示パフォーマンスを向上させています。
`lucide-react` は、アイコン表示に利用されており、`sonner` はユーザーへのフィードバック（トースト通知）に使用されています。
`@/lib` ディレクトリ内のユーティリティ関数（`permissions`, `constants`, `utils`）を利用して、コードの可読性と保守性を高めています。
`react-hook-form` や `zod` といったライブラリは、このファイルでは直接使用されていませんが、`onEditRole` コールバックを通じて、フォーム操作を含むより複雑な権限変更フローに連携することが想定されます。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[TeamUserList Component] --> B{users prop exists?};
    B -- true --> C[Render list of users];
    B -- false --> D[Display "No staff found" message];
    C --> E{For each user};
    E --> F[Determine if user is current user (isMe)];
    E --> G[Determine if user is owner (isOwner)];
    E --> H[Determine if user can be edited (canEdit)];
    E --> I[Render User Card];
    I --> J[Render Avatar (OptimizedAvatar or Placeholder)];
    J --> K{Is user pending?};
    K -- true --> L[Display pending avatar and "Unlinked" badge];
    K -- false --> M[Display avatar linked to MemberDetailModal];
    M --> N[Open MemberDetailModal on click];
    I --> O[Render User Info (Name, Email, Claim Code)];
    O --> P{Is user pending and has claim_code?};
    P -- true --> Q[Display claim_code and Copy button];
    Q --> R[Call copyCode function on click];
    R --> S[Show success toast];
    I --> T[Render Role Badge];
    T --> U[Apply dynamic styling based on role];
    I --> V{Can user be edited?};
    V -- true --> W[Render Settings Button];
    W --> X[Call onEditRole function on click];
    X --> Y[Opens role editing modal/form];
```

## 4. 主要な関数・コンポーネント
- **`TeamUserList({ users, currentUserId, onEditRole })`**:
    - **役割**: チームメンバーの一覧を表示し、各メンバーの情報をレンダリングするメインコンポーネント。
    - **入力**:
        - `users`: `TeamUser` 型の配列。表示するメンバーのリスト。
        - `currentUserId`: 現在ログインしているユーザーのID (string)。
        - `onEditRole`: ユーザーの役割を編集するためのコールバック関数 (`(user: TeamUser) => void`)。
    - **出力**: メンバーリストのUI。
- **`copyCode(code: string)`**:
    - **役割**: 指定された連携コードをクリップボードにコピーし、成功メッセージをトーストで表示する。
    - **入力**: `code` (string)。コピーするコード。
    - **出力**: なし (副作用としてクリップボード操作とトースト表示)。
- **`OptimizedAvatar`**:
    - **役割**: パフォーマンスを最適化されたアバターコンポーネント。srcがnullの場合は、提供されたフォールバック文字を表示する。
    - **入力**: `src` (string | null)、`fallback` (string)、`className` (string)。
    - **出力**: アバター画像またはフォールバック文字。
- **`MemberDetailModal`**:
    - **役割**: ユーザーの詳細情報を表示するためのモーダルコンポーネント。
    - **入力**: `teamId` (string)、`targetId` (string)、`type` ("user" | "team")。
    - **出力**: クリック時にモーダルを開くUI。
- **`Badge`**:
    - **役割**: ユーザーのステータス（YOU, 未連携）や役割（OWNER, MEMBERなど）を示すラベル。
    - **入力**: `variant` ("secondary", "outline"), `className` (string), 子要素。
    - **出力**: バッジUI。
- **`Button`**:
    - **役割**: 役割編集ボタン。
    - **入力**: `variant` ("ghost"), `size` ("sm"), `className` (string), `onClick` (function)。
    - **出力**: ボタンUI。
- **`Settings` / `Copy` (lucide-react)**:
    - **役割**: 設定変更やコードコピーを示すアイコン。
    - **入力**: `size` (number), `className` (string)。
    - **出力**: アイコンUI。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - このコンポーネント自体は直接Supabaseテーブルにアクセスしていませんが、`users` プロパティは `TeamUser` 型として定義されており、これはSupabaseの `users` テーブルや `team_members` テーブルなどの関連テーブルから取得されたデータ構造を想定しています。
    - `TeamUser` 型の定義は `src/app/teams/[id]/members/types.ts` に存在すると推測されます。
- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築
    - `lucide-react`: アイコン
    - `sonner`: トースト通知
    - `next/navigation` (`useParams`): URLパラメータの取得
    - `@/components/ui/*` (Shadcn/ui): UIコンポーネント（Avatar, Badge, Button）
    - `@/components/optimized-avatar`: カスタム最適化アバターコンポーネント
    - `@/components/member-detail-modal`: メンバー詳細モーダルコンポーネント
    - `@/lib/permissions` (`getRoleLabel`): 役割ラベル取得関数
    - `@/lib/constants` (`ROLES`): 役割定義定数
    - `@/lib/utils` (`cn`): クラス名結合ユーティリティ
- **依存している環境変数**:
    - このコンポーネント自体は、明示的に依存する環境変数をコード内で参照していませんが、`OptimizedAvatar` や `MemberDetailModal` など、内部で画像URLやAPIエンドポイントにアクセスするコンポーネントは、環境変数に依存している可能性があります（例: `NEXT_PUBLIC_SUPABASE_URL` など）。

## 6. セキュリティ・パフォーマンス上の注意点
- **アクセス制御**:
    - `canEdit` フラグにより、現在のユーザー自身やチームオーナーの役割編集ボタンは非表示になっています。これにより、不正な権限変更を防いでいます。
    - `is_pending` の状態にあるユーザーも編集対象から除外されています。
- **パフォーマンス**:
    - `OptimizedAvatar` コンポーネントの使用は、アバター画像のロードパフォーマンスを改善することを意図しています。`src={null}` が指定されている場合、画像ローディングのオーバーヘッドを回避できます。
    - メンバーリストが非常に長くなる場合、仮想スクロールなどのパフォーマンス最適化を検討する必要があります。
    - `cn` 関数によるクラス名の効率的な結合は、パフォーマンスに悪影響を与えません。
- **コードコピー**:
    - `navigator.clipboard.writeText` は、HTTPS接続またはローカルホストで実行されている場合にのみ機能します。HTTP接続ではセキュリティ上の理由から失敗する可能性があります。
- **データ取得**:
    - `users` プロパティは、このコンポーネントがレンダリングされる前にサーバーサイドまたはクライアントサイドで取得されている必要があります。データ取得のパフォーマンスがリスト表示の遅延に影響します。
```