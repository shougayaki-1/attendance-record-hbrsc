```markdown
---
source_hash: b4039f375f59b71d7afd313a3e1505e0
---

# member-dialog.tsx の解説

## 1. 概要
このコンポーネントは、チームメンバーの追加・編集・削除を行うためのモーダルダイアログを提供します。選手またはスタッフとしての登録、所属グループの選択、学年計算（学校カテゴリの場合）などの機能を含みます。

## 2. 設計意図と役割
`MemberDialog` コンポーネントは、チーム管理画面におけるメンバー情報のCRUD操作を担います。React Server Components (RSC) 環境下で、サーバーアクション (`addMemberSimple`, `updateMember`, `deleteMember`, `unarchiveMember`) と連携し、クライアントサイドでのインタラクティブなUIを提供します。`Dialog` コンポーネント (`@radix-ui/react-dialog`) を基盤とし、`shadcn/ui` のコンポーネント群を用いてUIを構築しています。`UnifiedMember` 型を介して、フロントエンドとバックエンド（Supabase）のデータ構造を統一的に扱います。オプティミスティックアップデートをサポートし、UIの応答性を向上させています。

## 3. ロジックフロー / 構造図 (Mermaid)
```mermaid
graph TD
    A[MemberDialog Component] --> B{Is Controlled?};
    B -- Yes --> C[Use controlled state (open, onOpenChange)];
    B -- No --> D[Use internal state (internalOpen, setInternalOpen)];
    C --> E[Render Dialog with controlled props];
    D --> F[Render Dialog with internal props];
    E --> G[Handle Open/Close via parent];
    F --> H[Handle Open/Close internally];
    A --> I[Initialize State based on 'member' prop];
    I --> J[Set name, email, birthday, role, group_ids, etc.];
    A --> K[Handle registration type change (Player/Staff)];
    K --> L[Adjust default role and initial group selection];
    A --> M[Calculate Grade (if SCHOOL category)];
    M --> N[Use birthday, baseGraduationAge, fMonth, fDay];
    A --> O{Submit Form};
    O --> P[Perform client-side validation];
    P -- If valid --> Q[Call onOptimisticUpdate];
    Q --> R[Close Dialog];
    R --> S[Call Server Action (add/update)];
    S --> T[Handle Server Response];
    T -- Success --> U[Router Refresh (if no optimistic update)];
    T -- Error --> V[Show Toast Error];
    O --> W{Delete Action};
    W --> X[Call onOptimisticUpdate (delete)];
    X --> Y[Close Dialog];
    Y --> Z[Call Server Action (delete)];
    A --> AA[Handle Unarchive Action];
    AA --> AB[Call onOptimisticUpdate (update status)];
    AB --> AC[Close Dialog];
    AC --> AD[Call Server Action (unarchive)];
```

## 4. 主要な関数・コンポーネント
- **`MemberDialog({ ... })`**: メインコンポーネント。メンバーの追加・編集・削除UIを提供します。
    - **props**:
        - `open`: Dialogの開閉状態 (制御モード用)。
        - `onOpenChange`: Dialogの開閉状態変更ハンドラ (制御モード用)。
        - `trigger`: Dialogを開くためのトリガー要素 (例: Button)。
        - `member`: 編集対象のメンバーデータ (nullの場合は新規追加)。
        - `teamId`: 対象チームのID。
        - `teamCategory`: チームのカテゴリ (例: `TEAM_CATEGORY.SCHOOL`)。
        - `gradeConfig`: 学年計算に使用する設定。
        - `groups`: 所属可能なグループのリスト。
        - `fMonth`, `fDay`: 学年計算の基準月日。
        - `baseGraduationAge`: 学年計算の基準年齢 (デフォルト 12)。
        - `onOptimisticUpdate`: オプティミスティックアップデート実行時のコールバック。
    - **state**:
        - `internalOpen`: Dialogの開閉状態 (非制御モード用)。
        - `avatarUrl`: アバター画像のURL。
        - `isSubmitting`: フォーム送信中のフラグ。
        - `errors`: フォームバリデーションエラー。
        - `selectedGroupIds`: 選択されているグループIDの配列。
        - `birthday`: メンバーの生年月日 (YYYY-MM-DD形式)。
        - `role`: メンバーの役割 (例: "general", "coach")。
        - `regType`: 登録タイプ ("player" or "staff")。
        - `email`: メンバーのメールアドレス。
        - `name`: メンバーの名前。
    - **`useEffect`**:
        - Dialogが開かれた際に、`member` propに基づいてフォームの初期値を設定します。
        - `regType` や `open` 状態の変更に応じて、デフォルトのグループや役割を調整します。
    - **`calculatedGrade`**: 計算された学年ラベル。
    - **`handleSave(formData)`**: フォーム送信処理。クライアントサイドバリデーション、オプティミスティックアップデート、サーバーアクションの呼び出しを行います。
    - **`handleDelete()`**: メンバー削除処理。確認ダイアログ、オプティミスティックアップデート、サーバーアクションの呼び出しを行います。
    - **`handleUnarchive()`**: アーカイブされたメンバーの復元処理。確認ダイアログ、オプティミスティックアップデート、サーバーアクションの呼び出しを行います。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `groups` (インポートされている `Group` 型の元)
    - `members` (暗黙的に `UnifiedMember` 型を通じて操作)
- **インポートしている主要ライブラリ**:
    - `react` (useState, useEffect)
    - `next/navigation` (useRouter)
    - `lucide-react` (アイコン)
    - `sonner` (Toast通知)
- **依存しているコンポーネント**:
    - `@/components/ui/button`
    - `@/components/ui/input`
    - `@/components/ui/label`
    - `@/components/ui/dialog`
    - `@/components/ui/select`
    - `@/components/ui/form-error`
    - `@/components/group-tree-select`
- **依存しているユーティリティ・型**:
    - `UnifiedMember` ( "@/types/app")
    - `addMemberSimple`, `updateMember`, `deleteMember`, `unarchiveMember` ( "@/app/teams/[id]/members/actions")
    - `cn` ( "@/lib/utils")
    - `calculateGraduationYearFromDob`, `getGradeLabel` ( "@/lib/grade-logic")
    - `GradeConfig` ( "@/lib/grade-logic")
    - `TEAM_CATEGORY`, `MEMBER_STATUS` ( "@/lib/constants")
    - `Group` ( "@/types/supabase")
    - `MemberOptimisticAction` ( "@/app/teams/[id]/members/types")
- **依存している環境変数**: なし (直接的な参照はない)

## 6. セキュリティ・パフォーマンス上の注意点
- **バリデーション**:
    - クライアントサイドでの基本的なバリデーション (`name`の必須入力、`birthday`の必須入力など) が実装されています。
    - サーバーアクション (`actions.ts`内) での厳密なバリデーションが別途必要です。
    - `email` フィールドは `type="email"` でブラウザによる基本的な形式チェックが行われます。
- **CSRF対策**: サーバーアクションはNext.jsのデフォルトのCSRF保護メカニズムを利用するものと推測されます。
- **パフォーマンス**:
    - オプティミスティックアップデート (`onOptimisticUpdate`) により、ユーザーはサーバーからの応答を待たずにUIの変更を確認でき、体感速度が向上します。
    - Dialog Contentは `max-h-[90vh] overflow-y-auto` により、画面サイズに応じてスクロール可能となっており、大量のグループや長いフォームでも操作性を保ちます。
    - `useRouter` を用いた `router.refresh()` は、データ変更後にページ全体をリフレッシュするため、サーバーキャッシュの無効化とデータ同期に寄与します。オプティミスティックアップデートが使われない場合にのみ実行されます。
- **認可**: メンバーの追加・編集・削除権限は、サーバーアクション側で適切に実装されている必要があります。このコンポーネント単体では認可ロジックは含まれていません。
```