---
source_hash: f1e0d9e2310af19100c2fdeab836944c
---

# src/types/app.ts の解説

## 1. 概要
本ファイルは、Supabaseのデータベーススキーマをベースに、アプリケーション全体で利用する**型定義（TypeScript Interface/Type）を統合・拡張**するデータ定義層です。DBの生データとフロントエンドの表示用データを橋渡しする役割を担います。

## 2. 設計意図と役割
- **DBスキーマとの同期**: Supabase CLIで生成された `Database` 型をラップし、テーブル構造の変更に強いコードベースを維持します。
- **データ構造の最適化**: `Pick` や `&`（交差型）を活用し、複数テーブルをJOINした状態や、特定のUIコンポーネントに特化した型を定義することで、フロントエンドでの型安全性を担保します。
- **ドメイン知識の集約**: イベント、メンバー、権限といった主要なドメインモデルの定義を一箇所に集約し、仕様の不整合を防ぎます。

## 3. ロジックフロー / 構造図 (Mermaid)
本ファイルにおける型の継承・拡張関係を図解します。

```mermaid
classDiagram
    class Database {
        <<Supabase Generated>>
    }

    class BaseTypes {
        Team
        Event
        Member
        Attendance
        Group
    }

    class ExtendedTypes {
        EventWithTeam
        AnnouncementWithTeam
        MemberWithTeam
        UnifiedMember
        MemberForList
    }

    class AppState {
        GlobalData
        UserPermissions
    }

    Database --> BaseTypes : 1:1 Mapping
    BaseTypes --> ExtendedTypes : Extension / Pick
    BaseTypes --> AppState : Composition
    ExtendedTypes --> AppState : Composition
```

## 4. 主要な型定義
### A. 基本テーブル型
Supabaseのテーブル行（Row）をそのまま、あるいは微調整してエクスポートします。
- **Member**: `members` テーブルの型。`birthday` フィールドの型を柔軟にするための調整が含まれています。
- **AnyTemplate**: 4種類のテンプレート型のいずれかを表すUnion型です。

### B. UI・表示用拡張型（Relation Types）
関連テーブルのデータを結合した、実際の画面表示で多用される型です。
- **EventWithTeam**: イベント詳細に加え、主催チーム情報と出欠リストを内包します。
- **EventWithMyAttendance**: ユーザー個人のノルマ（required/completed）を追加した型です。
- **UnifiedMember**: メンバー情報に加え、所属グループID、オーナーフラグ、認証情報（Email/PIN）などを統合した管理用モデルです。
- **MemberForList**: メンバー一覧表示用に最適化。チームカテゴリや所属グループ名をJOINしています。

### C. アプリケーション状態管理
- **GlobalData**: アプリ起動時に取得するマスターデータ（チーム、グループ、テンプレート、ロールマップ）の集合体です。
- **UserPermissions**: 現在のユーザーが「家族」「マネージャー」「管理者」のいずれであるかを判定するフラグ群です。

## 5. データモデル・依存関係
### 利用しているSupabaseテーブル
- `teams`, `events`, `announcements`, `members`, `attendances`, `groups`
- 各種テンプレート: `event_templates`, `location_templates`, `description_templates`, `announcement_templates`
- その他: `announcement_reads` (既読管理用)

### インポートしている主要ライブラリ
- `@/types/supabase`: Supabase CLIによって自動生成された型定義ファイル。

## 6. セキュリティ・パフォーマンス上の注意点
- **データ露出の制御**: `Pick<Team, 'name' | 'logo_url'>` のように、必要なフィールドのみを抽出して定義しています。これは、不要な情報（内部IDや設定値など）が意図せずUI層に露出することを防ぎ、シリアライズ時のパフォーマンス向上にも寄与します。
- **型と実データの乖離**: 本ファイルは型定義のみであり、実際のデータの有無はSupabaseの**RLS (Row Level Security)** に依存します。例えば、`EventWithTeam` 型であっても、RLSによって `teams` が取得できない場合は `null` になる可能性があるため、オプショナルチェイニング等の考慮が必要です。
- **計算フィールド**: `EventWithMyAttendance` の `myAttendance` など、DBには存在しないフロントエンド固有の計算結果を保持する型が含まれています。これらの値の算出ロジックが、型の定義と一致していることを確認してください。