import Foundation

/// Supabase 接続情報。Web の NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY と同値にする。
/// 本番では Secrets.xcconfig や Info.plist 経由での注入を推奨（ハードコードを避ける）。
enum SupabaseConfig {
    /// 例: https://xxxxxxxx.supabase.co
    static let supabaseURL = URL(string: infoValue("SUPABASE_URL") ?? "https://xbtjfyqroqqpgywxdubv.supabase.co")!

    /// anon (public) key。RLS で保護されるためクライアント配布可。
    static let supabaseAnonKey = infoValue("SUPABASE_ANON_KEY") ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhidGpmeXFyb3FxcGd5d3hkdWJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcwNjc4MjQsImV4cCI6MjA4MjY0MzgyNH0.vqTuyJ74Ngm9IKi3fn5VlhVdODyQSEUzLeoqSN1Q97Q"

    /// Sign in with Apple / Universal Links 用。Web の NEXT_PUBLIC_BASE_URL 相当。
    static let baseURL = infoValue("BASE_URL") ?? "https://attendance-record-hbrsc.vercel.app"

    private static func infoValue(_ key: String) -> String? {
        Bundle.main.object(forInfoDictionaryKey: key) as? String
    }
}
