```markdown
---
source_hash: 8443e1d6a34d03896e942d0d0e6094d4
---

# src/app/family/page.tsx の解説

## 1. 概要
このページは、ログインしたユーザーの家族（子供たち）の情報を表示し、それぞれのイベントへの出欠席を管理するダッシュボードです。
ユーザーは自身の家族メンバーのリストを確認し、関連するイベントの出欠席状況を更新できます。
子供がまだ登録されていない場合は、登録を促すメッセージが表示されます。

## 2. 設計意図と役割
このページは、Next.jsApp Routerをベースに、サーバーサイドレンダリング（SSR）を利用して、ユーザーの家族情報とイベント情報を効率的に取得・表示することを目的としています。
Supabaseをバックエンドとして利用し、認証、データ永続化、およびリアルタイムなデータ取得を行います。
UIコンポーネントには、shadcn/uiを採用し、デザインシステムに基づいた統一感のあるUIを提供します。`OptimizedAvatar` コンポーネントは、画像表示のパフォーマンス最適化を目的として導入されました。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Start: FamilyPage Component] --> B{Create Supabase Client};
    B --> C{Get User};
    C -- No User --> D[Redirect to /login];
    C -- User exists --> E{Get Family User by user_id};
    E -- No Family User --> F[Redirect to /];
    E -- Family User exists --> G{Get Members by family_id};

    G -- No Members --> H[Render Empty State: "子供がまだ連携されていません"];
    H --> I[Show ClaimMemberDialog];

    G -- Members exist --> J{Get Teams for Members};
    J --> K{Get Events for Teams};
    K --> L{Get Attendances for Members and Events};

    L --> M[Render Family Dashboard];
    M --> N[Header: "My Family Dashboard"];
    N --> O[Buttons: Back, ClaimMemberDialog];
    M --> P[Map over Members];

    P --> Q[Card for each Member];
    Q --> R[CardHeader: Avatar, Name, Team Badge];
    Q --> S[CardContent: Event List];

    S --> T{Check if Events exist for Member's Team};
    T -- No Events --> U[Render "予定されているイベントはありません"];
    T -- Events exist --> V[Map over Events];

    V --> W[Event Details: Date, Time, Title, Location];
    W --> X[AttendanceToggle Component];

    X -- Update Attendance --> Y[Save to Supabase Attendances];
    Y --> Z[Re-render Attendance Status];
```

## 4. 主要な関数・コンポーネント

*   **`createClient()`**: Supabaseクライアントインスタンスを作成します。サーバーサイドでSupabaseのAPIにアクセスするために使用されます。
*   **`redirect(url: string)`**: 指定されたURLにクライアントをリダイレクトします。認証エラーやデータ未取得時に使用されます。
*   **`supabase.auth.getUser()`**: 現在ログインしているユーザーの情報を取得します。
*   **`supabase.from("family_users").select(...)`**: `family_users` テーブルからユーザーIDに基づいて家族IDを取得します。
*   **`supabase.from("members").select(...)`**: `members` テーブルから家族IDに基づいてメンバー情報（名前、チーム、アバターURLなど）を取得します。
*   **`supabase.from("events").select(...)`**: メンバーの所属チームに関連する、現在日時以降のイベントを取得します。
*   **`supabase.from("attendances").select(...)`**: 取得したイベントとメンバーに関連する出欠席情報を取得します。
*   **`ClaimMemberDialog`**: 新しい家族メンバーを登録するためのダイアログコンポーネントです。
*   **`AttendanceToggle`**: 各イベントに対するメンバーの出欠席状況（参加、欠席、未定）を切り替えるコンポーネントです。
*   **`OptimizedAvatar`**: メンバーのアバター画像を表示するためのコンポーネント。パフォーマンス最適化が施されています。
*   **`format(date: Date, formatString: string, options?: FormatOptions)`**: `date-fns` ライブラリを使用して日付や時刻を指定されたフォーマットで整形します。

## 5. データモデル・依存関係

*   **利用しているSupabaseテーブル**:
    *   `family_users`: ユーザーと家族の紐付け
    *   `members`: 家族メンバーの情報
    *   `teams`: チーム情報
    *   `events`: イベント情報
    *   `attendances`: メンバーのイベント出欠席情報
*   **インポートしている主要ライブラリ**:
    *   `next/navigation` (redirect): ナビゲーション制御
    *   `date-fns` (format, ja): 日付フォーマット
    *   `@/utils/supabase/server`: Supabaseクライアントのサーバーサイドインスタンス生成
    *   `@/components/ui/...`: shadcn/uiコンポーネント (Button, Card, CardContent, CardHeader, Badge)
    *   `@/components/optimized-avatar`: カスタムアバターコンポーネント
    *   `@/lib/constants`: ATTENDANCE_STATUSなどの定数
    *   `@/types/app` (MemberWithTeam): メンバーの型定義
*   **依存している環境変数**:
    *   SupabaseのURLとanonキー (Supabaseクライアント初期化時に使用される想定)

## 6. セキュリティ・パフォーマンス上の注意点

*   **認証**: `createClient()` と `supabase.auth.getUser()` により、ユーザー認証がサーバーサイドで確認され、未認証の場合はログインページへリダイレクトされます。
*   **認可**: SupabaseのRLS (Row Level Security) ポリシーによって、各ユーザーが自身の家族情報や関連データのみにアクセスできるよう、バックエンドレベルでのアクセス制御が期待されます。
*   **データ取得**: 必要なデータはサーバーサイドでまとめて取得し、クライアントへ渡すことで、クライアントサイドでのデータフェッチ処理を最小限に抑えています。
*   **パフォーマンス**:
    *   `OptimizedAvatar` コンポーネントの使用により、画像表示のパフォーマンスが向上します。
    *   イベントと出欠席情報の取得は、`team_id` や `member_id` を使った効率的なクエリで行われています。
    *   `gte("start_at", new Date().toISOString())` により、過去のイベントを fetching していません。
*   **データ整合性**: `map` 関数内で `any` 型を使用している箇所 (`rawMembers`) は、型安全性を高めるために、より厳密な型定義やバリデーションを検討することが望ましいです。
```