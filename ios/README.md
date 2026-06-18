# Attendance iOS (SwiftUI)

Next.js/Supabase 版「Attendance」の iOS ネイティブクライアント。バックエンド（Supabase の
スキーマ・RLS・RPC・Edge Functions）はリポジトリ共通の `supabase/` をそのまま利用する。

- Xcode プロジェクト: `ios/attendance/attendance.xcodeproj`
- Bundle ID: `jp.setb.attendance.app`
- ソース: `ios/attendance/attendance/`（Xcode 16 のファイルシステム同期グループ。
  このフォルダ配下に置いた `.swift` は自動でターゲットに含まれる）

実装方針・ロードマップの全体像は計画書（承認済み）を参照。現状は **v1 コア**
（認証 + イベント一覧/詳細 + 出欠回答 + APNs プッシュ + EventKit + 未読バッジ）のソースを実装済み。

## ディレクトリ構成（実装済み）

```
attendance/attendance/
├── attendanceApp.swift     @main。認証状態でルーティング（Login or RootTabView）
├── ContentView.swift       RootTabView（イベント / お知らせ / 設定タブ）
├── Core/
│   ├── SupabaseConfig.swift   接続情報（URL / anon key / baseURL）
│   ├── SupabaseManager.swift  SupabaseClient シングルトン
│   ├── AuthViewModel.swift    Email / Google / Apple サインイン + セッション監視
│   ├── PushManager.swift      APNs 登録 → apns_tokens 保存、未読バッジ
│   ├── AppDelegate.swift      APNs device token 受け取り
│   └── CalendarService.swift  EventKit で端末カレンダーに追加
├── Models/Models.swift     スキーマ対応 Codable 型（AttendanceStatus は DB と一致）
└── Features/
    ├── Auth/LoginView.swift
    ├── Events/EventListView.swift, EventDetailView.swift
    └── Announcements/AnnouncementListView.swift
```

## 残りのセットアップ（Xcode 側で手動）

1. **依存追加（SPM）** — まだ未追加
   - File → Add Package Dependencies → `https://github.com/supabase/supabase-swift`
   - プロダクト `Supabase` を `attendance` ターゲットに追加

2. **Capabilities（Signing & Capabilities）**
   - Sign in with Apple
   - Push Notifications
   - Background Modes → Remote notifications
   - （v2）App Groups: `group.jp.setb.attendance`（Widget と共有）

3. **Info.plist**
   - `NSCalendarsWriteOnlyAccessUsageDescription`（EventKit のカレンダー追加に必要）
   - 接続情報を Info.plist 経由で注入する場合は `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `BASE_URL`
     （未設定なら `SupabaseConfig.swift` の既定値プレースホルダを直接書き換え）

4. **接続情報** — `Core/SupabaseConfig.swift` の URL / anon key を Web の
   `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` と同値にする

5. **Supabase ダッシュボード**
   - Authentication → Providers で **Apple** と **Google** を有効化
   - Apple は Services ID / Key (.p8) / Team ID を登録

6. **APNs（プッシュ送信側）** — 鍵発行後
   - Apple Developer で APNs Auth Key (.p8) を発行し、Web 側の環境変数
     `APNS_KEY` / `APNS_KEY_ID` / `APNS_TEAM_ID` / `APNS_BUNDLE_ID`(=`jp.setb.attendance.app`) / `APNS_ENV` を設定
   - 送信ロジックは `src/lib/apns.ts`（未設定時は no-op）。`sendNotificationToTeam` から自動で叩かれる

## 注意

- `.xcodeproj` 内の `xcuserdata` 等はコミット不要（`ios/.gitignore` 参照）。
- シミュレータでは APNs 実機トークンを取得できない。プッシュ検証は実機で行う。
- この環境には Swift toolchain / Supabase SDK が無く、コンパイル検証は Xcode で実施すること。
