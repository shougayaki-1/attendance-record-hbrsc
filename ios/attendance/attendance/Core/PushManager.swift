import Foundation
import UIKit
import UserNotifications
import Supabase

/// APNs の認可リクエスト・登録・device token の Supabase 保存を担当。
/// 保存先は apns_tokens テーブル（Web-Push 用 push_subscriptions とは別系統）。
@MainActor
final class PushManager {
    static let shared = PushManager()
    private let deviceTokenKey = "apns_device_token"
    private init() {}

    /// 通知許可を求め、許可されたら remote 登録を開始。
    func requestAuthorizationAndRegister() async {
        let center = UNUserNotificationCenter.current()
        do {
            let granted = try await center.requestAuthorization(options: [.alert, .badge, .sound])
            guard granted else { return }
            UIApplication.shared.registerForRemoteNotifications()
        } catch {
            print("Push authorization error: \(error)")
        }
    }

    /// AppDelegate から渡された device token を apns_tokens に upsert。
    func saveDeviceToken(_ token: String) async {
        guard let userId = try? await supabase.auth.session.user.id else { return }
        #if DEBUG
        let environment = "sandbox"
        #else
        let environment = "production"
        #endif
        struct Payload: Encodable {
            let user_id: UUID
            let device_token: String
            let environment: String
            let updated_at: String
        }
        let payload = Payload(
            user_id: userId,
            device_token: token,
            environment: environment,
            updated_at: ISO8601DateFormatter().string(from: .now)
        )
        do {
            try await supabase
                .from("apns_tokens")
                .upsert(payload, onConflict: "device_token")
                .execute()
            UserDefaults.standard.set(token, forKey: deviceTokenKey)
        } catch {
            print("Failed to save APNs token: \(error)")
        }
    }

    /// この端末の通知登録を解除し、保存済み APNs token も削除する。
    func unregisterCurrentDevice() async {
        UIApplication.shared.unregisterForRemoteNotifications()
        guard let token = UserDefaults.standard.string(forKey: deviceTokenKey) else { return }
        try? await supabase.from("apns_tokens").delete().eq("device_token", value: token).execute()
        UserDefaults.standard.removeObject(forKey: deviceTokenKey)
    }

    /// アプリアイコンの未読バッジを設定。
    func setBadgeCount(_ count: Int) async {
        try? await UNUserNotificationCenter.current().setBadgeCount(count)
    }
}
