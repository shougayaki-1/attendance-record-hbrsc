```markdown
---
source_hash: 4774c0ee5c367f69df43d2717c65b622
---

# team-member-list.tsx の解説

## 1. 概要
このコンポーネントは、指定されたチームに所属するアクティブなメンバーのリストを表示します。
各メンバーは、アバター、名前、学年（またはスタッフ）、および未請求のメンバーには請求コードが表示されます。
管理権限を持つユーザーは、メンバー追加ダイアログを開くことができます。

## 2. 設計意図と役割
`TeamMemberList` コンポーネントは、チームビューにおいてメンバーリストを効果的に表示するために設計されています。
UIコンポーネント (`Card`, `CardContent` など) と、データ取得ロジック (`createClient` によるSupabaseアクセス)、および表示ロジック (`getGradeLabel` など) を統合しています。
`OptimizedAvatar` コンポーネントの使用は、パフォーマンス向上のための画像最適化を意図しています。
また、`hasRole` 関数との連携により、ユーザーの権限に応じた機能 (`MemberDialog` の表示) を提供します。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[TeamMemberList Component] --> B{Fetch Data};
    B --> C[Supabase: members Table];
    B --> D[Supabase: groups Table];
    C --> E[Filter: active members, order by graduation_year, name];
    D --> F[Order by name];
    E --> G[memberList Array];
    F --> H[groups Array];
    A --> I{Render UI};
    I --> J[Card Component];
    J --> K[CardHeader];
    K -- Conditional Rendering --> L{hasRole('admin')?};
    L -- Yes --> M[MemberDialog Trigger];
    L -- No --> N[No Trigger];
    J --> O[CardContent];
    O -- If memberList.length > 0 --> P[MemberList (<ul>)];
    P --> Q[Map memberList];
    Q --> R[List Item (<li>)];
    R --> S[OptimizedAvatar];
    R --> T[Member Info (Name, Grade/Staff)];
    R -- If not claimed --> U[Badge (Claim Code)];
    O -- Else --> V[No Members Message];
```

## 4. 主要な関数・コンポーネント
- **`TeamMemberList`**:
    - 役割: チームメンバーリストの表示と管理。
    - 入力:
        - `teamId`: 表示するチームのID (string)。
        - `teamCategory`: チームのカテゴリ ("school" または "general") (string)。
        - `gradeConfig`: 学年計算のための設定 (GradeConfig[])。
        - `fMonth`: 特定の月 (number)。
        - `fDay`: 特定の日 (number)。
        - `userRole`: 現在のユーザーのロール (Role)。
    - 出力: メンバーリストを表示するReactコンポーネント。

- **`createClient`**:
    - 役割: Supabaseクライアントインスタンスを作成します。
    - 入力: なし。
    - 出力: Supabaseクライアントインスタンス。

- **`OptimizedAvatar`**:
    - 役割: 画像URLまたはフォールバック文字でアバターを表示し、パフォーマンスを最適化します。
    - 入力: `src` (string), `fallback` (string), `className` (string)。
    - 出力: アバター表示コンポーネント。

- **`Badge`**:
    - 役割: 請求コードなどの短い情報を視覚的に表示します。
    - 入力: `variant` (string), `className` (string)。
    - 出力: バッジコンポーネント。

- **`Button`**:
    - 役割: メンバー追加ボタンなどを表示します。
    - 入力: `size` (string), `className` (string), 子要素。
    - 出力: ボタンコンポーネント。

- **`UsersIcon`, `UserPlus`**:
    - 役割: ルーシッドアイコンライブラリからのアイコンコンポーネント。
    - 入力: `className` (string)。
    - 出力: アイコンコンポーネント。

- **`MemberDialog`**:
    - 役割: メンバーの追加・編集を行うモーダルダイアログを表示します。
    - 入力: `trigger` (ReactNode), `member` (Member | null), `teamId` (string), `teamCategory` (string), `gradeConfig` (GradeConfig[]), `groups` (Group[]), `fMonth` (number), `fDay` (number)。
    - 出力: ダイアログコンポーネント。

- **`getGradeLabel`**:
    - 役割: 卒業年、学年設定、基準日をもとに学年ラベルを生成します。
    - 入力: `graduationYear` (number), `gradeConfig` (GradeConfig[]), `fMonth` (number), `fDay` (number)。
    - 出力: 学年ラベル (string)。

- **`hasRole`**:
    - 役割: ユーザーが特定のロールまたはそれ以上の権限を持っているか判定します。
    - 入力: `userRole` (Role), `requiredRole` (Role)。
    - 出力: 権限の有無 (boolean)。

- **`TEAM_CATEGORY`**:
    - 役割: チームカテゴリの定数。
    - 値: `{ SCHOOL: "school", GENERAL: "general" }` (型定義による)。

- **`Role`**:
    - 役割: ユーザーロールの型定義。
    - 値: `'admin' | 'member' | 'guest'` など (型定義による)。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `members`: メンバー情報 (id, name, avatar_url, graduation_year, family_id, claim_code, role, team_id, status)。
    - `groups`: グループ情報 (id, name, team_id)。

- **インポートしている主要ライブラリ**:
    - `@/utils/supabase/server`: Supabaseサーバーサイドクライアント。
    - `@/components/ui/*`: shadcn/uiのUIコンポーネント (Card, CardContent, CardHeader, CardTitle, Badge, Button)。
    - `@/components/optimized-avatar`: カスタム最適化アバターコンポーネント。
    - `lucide-react`: アイコンライブラリ。
    - `@/components/member-dialog`: カスタムメンバーダイアログコンポーネント。
    - `@/lib/grade-logic`: 学年計算ロジック。
    - `@/lib/constants`: 定数定義。
    - `@/lib/permissions`: 権限管理ロジック。

- **依存している環境変数**:
    - Supabaseクライアントの初期化に必要な環境変数 (例: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)。

## 6. セキュリティ・パフォーマンス上の注意点
- **セキュリティ**:
    - メンバー追加機能 (`MemberDialog`) は、`hasRole(userRole, 'admin')` によって管理ユーザーのみに表示されます。
    - Supabase RLS (Row Level Security) が適切に設定されていることを前提として、データ取得時に意図しないデータへのアクセスがないことを確認してください。
    - `claim_code` は、未請求メンバーを識別するための情報ですが、機密情報として扱うべきではありません。

- **パフォーマンス**:
    - `OptimizedAvatar` コンポーネントの使用により、画像表示のパフォーマンスが向上しています。
    - メンバーリストの `max-height` と `overflow-y-auto` により、多数のメンバーがいる場合でもUIのスクロールパフォーマンスが維持されます。
    - データ取得は `Promise.all` を使用して並列化されており、APIコールの遅延を最小限に抑えています。
    - `key` プロパティは `member.id` に設定されており、Reactのリストレンダリング効率を最適化しています。
```