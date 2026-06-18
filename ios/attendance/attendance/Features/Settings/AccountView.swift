import SwiftUI
import Combine
import Supabase
import UserNotifications
import UIKit

@MainActor
final class AccountViewModel: ObservableObject {
    @Published var newEmail = ""
    @Published var isWorking = false
    @Published var message: String?
    @Published var errorMessage: String?
    @Published var notificationStatus = "確認中"
    @Published var providers: [String] = []
    @Published var newPassword = ""

    func loadAccount() async {
        if let user = try? await supabase.auth.session.user {
            providers = Array(Set((user.identities ?? []).map(\.provider))).sorted()
        }
        await loadNotificationStatus()
    }

    func changePassword() async {
        guard newPassword.count >= 6 else { errorMessage = "パスワードは6文字以上で入力してください"; return }
        isWorking = true
        defer { isWorking = false }
        do {
            try await supabase.auth.update(user: UserAttributes(password: newPassword))
            newPassword = ""
            message = "パスワードを変更しました"
        } catch { errorMessage = error.localizedDescription }
    }

    func loadNotificationStatus() async {
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        switch settings.authorizationStatus {
        case .authorized, .provisional, .ephemeral: notificationStatus = "オン"
        case .denied: notificationStatus = "オフ"
        case .notDetermined: notificationStatus = "未設定"
        @unknown default: notificationStatus = "不明"
        }
    }

    func enableNotifications() async {
        await PushManager.shared.requestAuthorizationAndRegister()
        await loadNotificationStatus()
    }

    func disableNotifications() async {
        await PushManager.shared.unregisterCurrentDevice()
        message = "この端末への通知登録を解除しました"
        await loadNotificationStatus()
    }

    /// メールアドレス変更（Supabase Auth。確認メールが送られる）。
    func changeEmail() async {
        let email = newEmail.trimmingCharacters(in: .whitespaces)
        guard email.contains("@") else { errorMessage = AppMessages.invalidEmail; return }
        isWorking = true
        defer { isWorking = false }
        do {
            try await supabase.auth.update(user: UserAttributes(email: email))
            message = "確認メールを送信しました。新しいメールアドレスで認証してください。"
            newEmail = ""
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// カレンダー購読トークンを再生成（既存購読URLは無効になる）。
    func regenerateCalendarToken() async {
        isWorking = true
        defer { isWorking = false }
        do {
            guard let userId = try? await supabase.auth.session.user.id else { return }
            try await supabase.from("profiles")
                .update(["calendar_token": UUID().uuidString])
                .eq("id", value: userId)
                .execute()
            message = "カレンダーURLを再生成しました。"
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// アカウント削除（REST 経由で Admin API を使う。Web の deleteAccount と同じガード）。
    /// 成功時 true を返す（呼び出し側でサインアウトする）。
    func deleteAccount() async -> Bool {
        isWorking = true
        defer { isWorking = false }
        do {
            guard let token = try? await supabase.auth.session.accessToken,
                  let url = URL(string: "\(SupabaseConfig.baseURL)/api/account/delete") else {
                errorMessage = "認証エラー"; return false
            }
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            let (data, response) = try await URLSession.shared.data(for: req)
            let code = (response as? HTTPURLResponse)?.statusCode ?? 0
            if code == 200 { return true }
            struct ErrBody: Decodable { let error: String? }
            errorMessage = (try? JSONDecoder().decode(ErrBody.self, from: data))?.error ?? "削除に失敗しました (\(code))"
            return false
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}

/// アカウント設定（メール変更・カレンダー再生成・退会）。
struct AccountView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @StateObject private var vm = AccountViewModel()
    @State private var confirm: ConfirmAction?

    var body: some View {
        List {
            Section("ログイン方法") {
                LabeledContent("連携中", value: vm.providers.isEmpty ? "確認できません" : vm.providers.joined(separator: ", "))
            }
            Section("メールアドレスの変更") {
                TextField("新しいメールアドレス", text: $vm.newEmail)
                    .keyboardType(.emailAddress).textInputAutocapitalization(.never)
                Button("変更する") { Task { await vm.changeEmail() } }
                    .disabled(vm.isWorking || vm.newEmail.isEmpty)
            }

            if vm.providers.contains("email") {
                Section("パスワードの変更") {
                    SecureField("新しいパスワード（6文字以上）", text: $vm.newPassword)
                        .textContentType(.newPassword)
                    Button("パスワードを変更") { Task { await vm.changePassword() } }
                        .disabled(vm.isWorking || vm.newPassword.count < 6)
                }
            }

            Section {
                Button("カレンダーURLを再生成") {
                    confirm = ConfirmAction(
                        title: "カレンダーURLを再生成しますか？",
                        message: "既存の購読URLは使えなくなります。",
                        buttonTitle: "再生成", role: nil,
                        action: { Task { await vm.regenerateCalendarToken() } }
                    )
                }
                .disabled(vm.isWorking)
            } footer: {
                Text("不正に共有された購読URLを無効化したい場合に使用します。")
            }

            Section("通知") {
                LabeledContent("この端末", value: vm.notificationStatus)
                Button("通知を有効にする") { Task { await vm.enableNotifications() } }
                    .disabled(vm.isWorking)
                Button("この端末の通知登録を解除", role: .destructive) {
                    Task { await vm.disableNotifications() }
                }
                Button("iOSの通知設定を開く") {
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) {
                        UIApplication.shared.open(url)
                    }
                }
            }

            Section {
                Button("アカウントを削除", role: .destructive) {
                    confirm = ConfirmAction(
                        title: "本当にアカウントを削除しますか？",
                        message: "この操作は取り消せません。すべてのデータが失われます。",
                        buttonTitle: "削除する",
                        action: {
                            Task {
                                if await vm.deleteAccount() { await auth.signOut() }
                            }
                        }
                    )
                }
                .disabled(vm.isWorking)
            } footer: {
                Text("チームのオーナー・家族グループの管理者は、先に譲渡または削除が必要です。")
            }
        }
        .navigationTitle("アカウント")
        .task { await vm.loadAccount() }
        .confirmDialog($confirm)
        .alert("完了", isPresented: .constant(vm.message != nil)) {
            Button("OK") { vm.message = nil }
        } message: { Text(vm.message ?? "") }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
    }
}
