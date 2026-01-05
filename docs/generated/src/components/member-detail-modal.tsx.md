source_hash: 884d8d77617f30607b6c1ba4e3bf3bcd
---

# member-detail-modal.tsx の解説

## 1. 概要
このコンポーネントは、特定のメンバーまたはユーザーの詳細情報をモーダルウィンドウで表示します。
メンバーの本人情報、保護者、子供の情報をまとめて確認でき、UI/UXを向上させます。
ユーザーの操作に応じて動的にデータをロードし、ローディング状態も表示します。

## 2. 設計意図と役割
このコンポーネントは、アプリケーション内のメンバーやユーザーに関する詳細情報を、インタラクティブかつ整理された形式で提供するために設計されています。
**役割**:
*   **UIコンポーネント**: Reactコンポーネントとして、UIの一部を構成します。
*   **データフェッチング**: ユーザーの操作（モーダルを開く）に応じて、`getMemberFamilyDetails` アクションを非同期で呼び出し、必要なデータを取得します。
*   **状態管理**: モーダルの開閉状態 (`open`)、データ取得中のローディング状態 (`loading`)、取得したデータ (`data`) を管理します。
*   **コンポーザビリティ**: `children` プロパティを通じて、モーダルを開くためのトリガー要素（ボタンなど）を外部から注入可能にします。

**使用技術スタックの意図**:
*   **React Hooks (`useState`)**: コンポーネントのローカル状態（開閉、ローディング、データ）を管理するために使用します。
*   **Next.js (`"use client"`)**: クライアントサイドでのインタラクティブな動作を実現するために、クライアントコンポーネントとしてマークします。
*   **Shadcn/ui**: UIコンポーネント（Dialog, Avatar, Badgeなど）は、再利用可能でアクセシブルなUIを構築するためにShadcn/uiライブラリから提供されています。これにより、UIの一貫性と開発効率を向上させています。
*   **Lucide React**: アイコン（Loader2, Users, Baby）は、UI要素の視覚的な表現を豊かにするために使用されます。
*   **Action Functions (`getMemberFamilyDetails`)**: サーバーサイドロジック（データ取得）とクライアントサイドUIを分離し、安全かつ効率的なデータ通信を実現します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[MemberDetailModal コンポーネント] --> B{Dialog コンポーネント};
    B -- props --> C[open, onOpenChange];
    C -- onOpenChange --> D[handleOpen 関数];
    D -- isOpen --> E{if isOpen and !data};
    E -- true --> F[setLoading(true)];
    F --> G[getMemberFamilyDetails(teamId, targetId, type) 実行];
    G -- success --> H[setData(res)];
    G -- error --> I[console.error(e)];
    H --> J[setLoading(false)];
    I --> J;
    J --> K[DialogContent コンポーネント];
    K --> L{loading ?};
    L -- true --> M[Loader2 表示];
    L -- false --> N{data ?};
    N -- true --> O[詳細情報 (本人, 保護者, 子供) 表示];
    N -- false --> P[データが見つかりません 表示];
    B -- DialogTrigger --> Q[children (トリガー要素)];
    Q -- click --> B;
```

## 4. 主要な関数・コンポーネント
*   **`MemberDetailModal({ children, teamId, targetId, type }: Props)`**:
    *   **役割**: メンバー/ユーザーの詳細情報を表示するモーダルコンポーネント。
    *   **入力**:
        *   `children`: モーダルを開くためのReactノード（例: ボタン、テキスト）。
        *   `teamId`: 詳細情報を取得する対象のチームID。
        *   `targetId`: 詳細情報を取得する対象のメンバー/ユーザーID。
        *   `type`: 取得対象の種類 ('member' または 'user')。
    *   **出力**: Dialogコンポーネント。

*   **`handleOpen(isOpen: boolean)`**:
    *   **役割**: Dialogの開閉イベントを処理し、必要に応じてデータを取得する関数。
    *   **入力**: `isOpen`: Dialogが開いたかどうかを示すブール値。
    *   **出力**: `setOpen`, `setLoading`, `setData` を呼び出し、コンポーネントの状態を更新。データ取得時には `getMemberFamilyDetails` を実行。

*   **Dialog**:
    *   **役割**: モーダルウィンドウの表示と制御を行うUIコンポーネント。`open` propで表示状態、`onOpenChange` propで開閉イベントを処理。

*   **DialogTrigger**:
    *   **役割**: Dialogを開くためのトリガー要素（`children`）をラップするコンポーネント。クリックイベントをDialogに伝達。

*   **DialogContent**:
    *   **役割**: Dialogのコンテンツ部分を表示するコンポーネント。

*   **Avatar, AvatarImage, AvatarFallback**:
    *   **役割**: ユーザーやメンバーのアバター画像を表示するためのコンポーネント。画像がない場合はイニシャルを表示。

*   **Badge**:
    *   **役割**: メンバーのロールなどの情報を視覚的に強調して表示するためのコンポーネント。

*   **Loader2**:
    *   **役割**: データ取得中のローディングインジケーターを表示するためのアイコン。

*   **Users, Baby**:
    *   **役割**: 保護者や子供のセクションを識別するためのアイコン。

*   **`getMemberFamilyDetails(teamId, targetId, type)`**:
    *   **役割**: サーバーサイドでメンバー/ユーザーの家族関連詳細情報を取得するアクション関数。
    *   **入力**: `teamId`, `targetId`, `type`。
    *   **出力**: `FamilyDetails` 型のオブジェクト、またはエラー。

## 5. データモデル・依存関係
*   **利用しているSupabaseテーブル**: (コードからは直接特定できませんが、`getMemberFamilyDetails` アクションが参照していると推測されます)
    *   `members` (またはそれに類するテーブル)
    *   `users` (またはそれに類するテーブル)
    *   `families` (またはそれに類するテーブル。保護者と子供の関係を管理)

*   **インポートしている主要ライブラリ**:
    *   `react` (Hooks: `useState`)
    *   `lucide-react` (Icons: `Loader2`, `Users`, `Baby`)
    *   `@/components/ui/dialog` (Shadcn/ui Dialog components)
    *   `@/components/ui/avatar` (Shadcn/ui Avatar components)
    *   `@/components/ui/badge` (Shadcn/ui Badge component)
    *   `@/actions/member-actions` (Custom Action: `getMemberFamilyDetails`, `FamilyDetails` type)

*   **依存している環境変数**:
    *   コードからは直接的な環境変数の依存関係は読み取れませんが、`getMemberFamilyDetails` アクション内でSupabaseクライアントなどの設定に依存している可能性があります。

*   **データ型**: `FamilyDetails` (インポート元: `@/actions/member-actions`)
    ```typescript
    // 推測される FamilyDetails 型定義 (実際の定義はインポート元で確認)
    type FamilyDetails = {
        self: {
            id: string;
            name: string;
            avatar_url: string | null;
            role: string;
        };
        parents: {
            id: string;
            name: string;
            avatar_url: string | null;
        }[];
        children: {
            id: string;
            name: string;
            avatar_url: string | null;
        }[];
    };
    ```

## 6. セキュリティ・パフォーマンス上の注意点
*   **セキュリティ**:
    *   **データアクセス制御**: `getMemberFamilyDetails` アクション内で、`teamId`, `targetId`, `type` に基づいて適切なアクセス権限チェックを行うことが重要です。Supabase RLS (Row Level Security) やサーバーサイドでの認証・認可チェックを実装してください。
    *   **情報漏洩**: モーダルに表示される情報は、ユーザーがアクセス権を持つべき情報のみに限定してください。コードからメールアドレス表示が削除されているのは、この観点からの配慮と考えられます。

*   **パフォーマンス**:
    *   **データフェッチング**: `getMemberFamilyDetails` は、モーダルが初めて開かれ、かつデータがまだ取得されていない場合にのみ実行されます (`!data` の条件)。これにより、不要なデータ取得を防ぎ、パフォーマンスを最適化しています。
    *   **ローディング表示**: データ取得中は `Loader2` コンポーネントを表示し、ユーザーに処理中であることを明示することで、UIの応答性を向上させています。
    *   **画像最適化**: `AvatarImage` に `src` を指定する際は、画像パスが有効であることを確認し、必要に応じて画像最適化（例: Next.js Imageコンポーネント、CDN利用）を検討すると、表示速度が向上します。
    *   **クライアントサイドレンダリング**: `"use client"` ディレクティブにより、このコンポーネントはクライアントサイドでレンダリングされます。初期レンダリングではSSR/SSGの恩恵を受けませんが、インタラクティブなUIとしては適切です。