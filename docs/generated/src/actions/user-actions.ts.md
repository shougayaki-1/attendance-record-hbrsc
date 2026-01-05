source_hash: e2b0b4580418abf2d0f0a0c18d86bd90
---

# src/actions/user-actions.ts の解説

## 1. 概要
このファイルは、ユーザーアカウントに関連するサーバーサイドのアクション（関数）を定義しています。具体的には、ユーザーアカウントの削除、カレンダー連携トークンの再生成、およびユーザーへの招待情報の取得といった機能を提供します。

## 2. 設計意図と役割
このモジュールは、Next.js の App Router におけるサーバーアクションとして実装されており、クライアントサイドからの直接的な呼び出しを想定しています。
ユーザーの退会処理においては、関連データの整合性を保つために、チームや家族グループのオーナー権限の有無を確認し、プロフィール画像の削除、そして Supabase の Admin API を用いたユーザー本体の削除といった一連の安全な削除プロセスを実行します。
カレンダー連携トークンの再生成では、ユーザーごとにユニークなトークンを生成し、データベースを更新するとともに、Next.js のキャッシュを無効化して最新のトークンが反映されるようにします。
招待情報の取得では、ログイン中のユーザーのメールアドレス宛に届いている未消化の招待を抽出し、ユーザーがスムーズにチームやグループに参加できるよう支援します。
技術スタックとしては、Next.js のサーバーアクション、Supabase のクライアントライブラリ ( `supabase-js` )、および Supabase の Admin API を利用しています。

## 3. ロジックフロー / 構造図 (Mermaid)

```mermaid
graph TD
    A[Client Request] --> B(user-actions.ts);
    B --> C{Select Action};

    C --> D{deleteAccount};
    D --> D1[Get User];
    D1 --> D2{Check Owned Teams};
    D2 -- Teams owned --> D3[Throw Error: Cannot delete owner team];
    D2 -- No Teams --> D4{Check Owned Families};
    D4 -- Families owned --> D5[Throw Error: Cannot delete family admin];
    D4 -- No Families --> D6[Get Profile Avatar URL];
    D6 --> D7{Delete Avatar Image};
    D7 --> D8[Create Admin Supabase Client];
    D8 --> D9[Delete User via Admin API];
    D9 -- Error --> D10[Throw Error: User deletion failed];
    D9 -- Success --> D11[Redirect to /login];

    C --> E{regenerateCalendarToken};
    E --> E1[Get User];
    E1 --> E2[Generate New UUID];
    E2 --> E3[Update Profile with New Token];
    E3 -- Error --> E4[Throw Error: Token update failed];
    E3 -- Success --> E5[Revalidate Path '/profile'];
    E5 --> E6[Return Success & New Token];

    C --> F{getMyInvitations};
    F --> F1[Get User];
    F1 --> F2[Query member_invitations];
    F2 -- Filter by email, expires_at, used_at --> F3[Return Invitations];
```

## 4. 主要な関数・コンポーネント
- **`deleteAccount()`**:
    - **役割**: ログイン中のユーザーアカウントを削除します。関連するチームや家族グループのオーナー権限がないか確認し、プロフィール画像を削除した後、Supabase Admin API を通じてユーザーを削除します。
    - **入力**: なし
    - **出力**: 成功した場合 `/login` へリダイレクト。失敗した場合はエラーをスローします。

- **`regenerateCalendarToken()`**:
    - **役割**: ログイン中のユーザーのカレンダー連携トークンを再生成し、データベースを更新します。
    - **入力**: なし
    - **出力**: 成功した場合 `{ success: true, token: newToken }` を返します。失敗した場合はエラーをスローします。

- **`getMyInvitations()`**:
    - **役割**: ログイン中のユーザーのメールアドレス宛に送信された、未使用かつ有効期限内の招待情報を取得します。
    - **入力**: なし
    - **出力**: 招待情報の配列。ユーザーがログインしていない場合やメールアドレスがない場合は空の配列を返します。

## 5. データモデル・依存関係
- **利用しているSupabaseテーブル**:
    - `users` (Supabase Auth)
    - `profiles`: ユーザープロファイル情報 (id, avatar_url, calendar_token など)
    - `teams`: チーム情報 (owner_id)
    - `families`: 家族グループ情報 (owner_id)
    - `member_invitations`: メンバー招待情報 (email, expires_at, used_at)

- **インポートしている主要ライブラリ**:
    - `@supabase/supabase-js`: Supabase クライアントライブラリ
    - `@/utils/supabase/server`: Supabase サーバーサイドクライアント生成ユーティリティ
    - `next/navigation`: `redirect` 関数 (Next.js)
    - `next/cache`: `revalidatePath` 関数 (Next.js)

- **依存している環境変数**:
    - `SUPABASE_SERVICE_ROLE_KEY`: Supabase Admin API 認証用のサービスロールキー
    - `NEXT_PUBLIC_SUPABASE_URL`: Supabase プロジェクトのURL

## 6. セキュリティ・パフォーマンス上の注意点
- **RLS (Row Level Security)**: Supabase の RLS ポリシーが適切に設定されていることを前提としています。特に `profiles`, `teams`, `families`, `member_invitations` テーブルへのアクセス制御は重要です。
- **Admin API の利用**: `deleteAccount` 関数では、`SUPABASE_SERVICE_ROLE_KEY` を使用して Supabase Admin API にアクセスします。このキーは機密情報であるため、`.env` ファイルなどで厳重に管理し、クライアントサイドに漏洩しないように注意してください。
- **エラーハンドリング**: データベース操作や外部API呼び出しで発生する可能性のあるエラーに対し、適切なハンドリングとユーザーへのフィードバック（エラーメッセージ表示）を行ってください。特に `deleteUser` の foreign key constraint エラーは、DBレベルでの依存関係解消が必要なため、ユーザーに管理者への問い合わせを促す必要があります。
- **キャッシュ管理**: `regenerateCalendarToken` 関数では、`revalidatePath("/profile")` を使用して、トークン更新後にプロファイルページのキャッシュを無効化しています。これにより、ユーザーは更新されたトークンを即座に反映させることができます。
- **認証**: 各関数で `supabase.auth.getUser()` を実行し、ユーザーがログインしているかを確認しています。未ログインの場合、適切なエラーをスローして処理を中断させます。