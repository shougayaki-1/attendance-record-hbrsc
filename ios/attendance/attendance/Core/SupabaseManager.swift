import Foundation
import Supabase

/// アプリ全体で共有する SupabaseClient のシングルトン。
/// セッションは supabase-swift 既定の Keychain ストレージに永続化される。
final class SupabaseManager {
    static let shared = SupabaseManager()

    let client: SupabaseClient

    private init() {
        client = SupabaseClient(
            supabaseURL: SupabaseConfig.supabaseURL,
            supabaseKey: SupabaseConfig.supabaseAnonKey,
            options: .init(
                auth: .init(
                    // ローカル保存セッションを常に初期セッションとして emit する新挙動に
                    // オプトイン（将来のデフォルト。これでランタイム警告も解消）。
                    emitLocalSessionAsInitialSession: true
                )
            )
        )
    }
}

/// 短縮アクセス用。
var supabase: SupabaseClient { SupabaseManager.shared.client }
