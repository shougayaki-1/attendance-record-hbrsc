```markdown
---
source_hash: 80cab6fab00882bbb99d0df76c6ea398
---

# read-stats.tsx の解説

## 1. 概要
このコンポーネントは、特定の情報（例: ドキュメント、記事など）がチームメンバーにどれだけ閲覧されたかを示す統計情報を表示します。
円グラフとリスト形式で、誰がいつ閲覧したか、または未読であるかを視覚的に把握できます。

## 2. 設計意図と役割
このコンポーネントは、情報共有の促進と進捗管理を目的としています。
- **情報共有の可視化**: 誰が情報にアクセスしたかを明確にし、コミュニケーションのきっかけを提供します。
- **進捗管理**: 未読メンバーを特定し、フォローアップを促すことで、情報伝達の確実性を高めます。
- **再利用性**: ユーザーリスト表示ロジックを `UserList` コンポーネントとして分離し、コードの可読性と保守性を向上させています。
- **UIライブラリ**: `shadcn/ui` のカード、タブ、アバターコンポーネントを利用し、一貫性のあるモダンなUIを実現しています。
- **グラフ描画**: `recharts` を使用して、インタラクティブな円グラフを実装しています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[ReadStats Component] --> B(Data Processing);
    B --> C{Read/Unread Users Calculation};
    B --> D(Stats Data for Chart);
    B --> E(Read Rate Calculation);

    A --> F(UI Rendering);
    F --> G[Card: Read Rate Summary];
    G --> H(ResponsiveContainer + PieChart);
    H --> I(Tooltip);
    G --> J(Read Rate Percentage & Count);

    F --> K[Card: View Status Details];
    K --> L(Tabs: All, Read, Unread);
    L --> M(TabsContent: All);
    M --> N(UserList: Unread);
    M --> O(UserList: Read);
    L --> P(TabsContent: Read);
    P --> Q(UserList: Read);
    L --> R(TabsContent: Unread);
    R --> S(UserList: Unread);

    subgraph UserList Component
        T[UserList Component] --> U(Map Users to UI Elements);
        U --> V{Display Avatar, Name};
        U --> W{Display Read Status (Badge, Timestamp)};
        U --> X{Handle Empty State};
    end
```

## 4. 主要な関数・コンポーネント
- **`ReadStats` (React Component)**:
    - **役割**: 閲覧統計情報を集計し、円グラフ、既読率、ユーザーリストなどのUI要素をレンダリングするメインコンポーネント。
    - **入力**: `targetUsers` (対象ユーザーのプロフィールリスト), `readRecords` (閲覧記録リスト), `teamId` (チームID)
    - **出力**: 閲覧統計情報を含むUI
    - **内部ロジック**:
        - `readRecords` と `targetUsers` を基に、既読ユーザーと未読ユーザーを分離。
        - 既読率を計算。
        - `recharts` を使用して円グラフデータを生成。
        - `shadcn/ui` の `Card`, `Tabs` コンポーネントを用いてUIを構築。
        - `UserList` コンポーネントを条件に応じてレンダリング。

- **`UserList` (React Component)**:
    - **役割**: 指定されたユーザーリストを、アバター、名前、既読ステータス、既読日時とともに一覧表示するヘルパーコンポーネント。
    - **入力**: `users` (表示するユーザーのリスト), `isRead` (既読ステータスを示すブーリアン), `teamId` (チームID)
    - **出力**: ユーザーリストのUI
    - **内部ロジック**:
        - ユーザーリストをループ処理し、各ユーザーの情報を `Avatar`, `MemberDetailModal`, `Badge` などを用いて表示。
        - `isRead` フラグに応じて、既読または未読の表示を切り替え。
        - ユーザーが存在しない場合のフォールバックUIを提供。

- **`MemberDetailModal` (External Component)**:
    - **役割**: ユーザーのアバターや名前をクリックした際に、詳細情報を表示するモーダルを開くためのコンポーネント。
    - **依存**: `components/member-detail-modal`
    - **入力**: `teamId`, `targetId`, `type` (e.g., "user")
    - **出力**: クリック可能なUI要素（アバター、名前など）

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - (直接のコードからは参照されていませんが、`targetUsers` および `readRecords` は、おそらく以下のようなテーブルから取得されたデータと推測されます。)
    - `users` テーブル: ユーザーのID, 名前, アバターURL, メールアドレスなど
    - `read_records` テーブル: 閲覧記録 (user_id, read_at など)

- **インポートしている主要ライブラリ**:
    - `react`: UIコンポーネントの構築
    - `recharts`: グラフ描画 (PieChart, Cell, ResponsiveContainer, Tooltip)
    - `date-fns`: 日付フォーマット (`format`)
    - `lucide-react`: アイコン (`CheckCircle2`, `XCircle`, `Users`, `MailOpen`)
    - `@/components/ui/card`, `@/components/ui/tabs`, `@/components/ui/avatar`, `@/components/ui/badge`: `shadcn/ui` によるUIコンポーネント
    - `@/components/member-detail-modal`: ユーザー詳細モーダルコンポーネント

- **依存している環境変数**:
    - (直接的な環境変数の使用はコード上見られませんが、`AvatarImage` の `src` など、バックエンドからのデータ取得にはAPIキーなどが間接的に必要となる場合があります。)

## 6. セキュリティ・パフォーマンス上の注意点
- **データ取得**: `targetUsers` と `readRecords` のデータは、このコンポーネントの親コンポーネントまたはAPIルートで取得されると想定されます。これらのデータ取得処理における認証・認可、およびデータ量の最適化（例: 必要なユーザーのみ取得、ページネーション）が重要です。
- **`MemberDetailModal`**: このコンポーネントは、ユーザー詳細モーダルを開くために `teamId` と `targetId` を渡していますが、モーダル自体のセキュリティ（不正なIDによるアクセス防止など）は `MemberDetailModal` コンポーネント側で適切に実装されている必要があります。
- **パフォーマンス**: ユーザー数が非常に多い場合、`UserList` コンポーネントのレンダリングパフォーマンスに影響が出る可能性があります。大量のリスト表示には、仮想リスト（例: `react-window`, `react-virtualized`）の導入を検討してください。
- **ローディング/エラーハンドリング**: データのロード中や取得失敗時のUI（ローディングスピナー、エラーメッセージ）は、親コンポーネントまたはデータ取得層で実装する必要があります。
```