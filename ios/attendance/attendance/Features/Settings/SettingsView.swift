import SwiftUI
import Combine
import Supabase
import UIKit

@MainActor
final class SettingsViewModel: ObservableObject {
    @Published var profile: Profile?
    @Published var isLoading = false
    @Published var errorMessage: String?

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            guard let userId = try? await supabase.auth.session.user.id else { return }
            profile = try await supabase
                .from("profiles")
                .select("id,name,email,avatar_url,calendar_token")
                .eq("id", value: userId)
                .single()
                .execute()
                .value
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// ICS フィードの購読 URL（Web の /api/calendar/[token] を再利用）。
    /// webcal:// にすると iOS カレンダーが購読ダイアログを開く。
    func calendarSubscriptionURL(webcal: Bool) -> URL? {
        guard let token = profile?.calendarToken else { return nil }
        let base = SupabaseConfig.baseURL
            .replacingOccurrences(of: "https://", with: webcal ? "webcal://" : "https://")
            .replacingOccurrences(of: "http://", with: webcal ? "webcal://" : "http://")
        return URL(string: "\(base)/api/calendar/\(token.uuidString)")
    }

    var appVersion: String {
        let v = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "-"
        let b = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "-"
        return "\(v) (\(b))"
    }
}

struct SettingsView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @StateObject private var vm = SettingsViewModel()
    @Environment(\.openURL) private var openURL
    @State private var showingCreateTeam = false

    var body: some View {
        List {
            Section("アカウント") {
                LabeledContent("名前", value: vm.profile?.name ?? "—")
                LabeledContent("メール", value: vm.profile?.email ?? "—")
                if let profile = vm.profile {
                    NavigationLink {
                        ProfileEditView(profile: profile, onSaved: { Task { await vm.load() } })
                    } label: {
                        Label("プロフィールを編集", systemImage: "person.text.rectangle")
                    }
                }
                NavigationLink {
                    AccountView()
                } label: {
                    Label("アカウント設定", systemImage: "key")
                }
            }

            Section("家族・連携") {
                NavigationLink {
                    FamilyView()
                } label: {
                    Label("家族・お子様の連携", systemImage: "person.2")
                }
            }

            Section("組織") {
                Button { showingCreateTeam = true } label: {
                    Label("新しい組織を作成", systemImage: "building.2")
                }
            }

            Section {
                if let webcal = vm.calendarSubscriptionURL(webcal: true) {
                    Button {
                        openURL(webcal)
                    } label: {
                        Label("端末カレンダーに購読", systemImage: "calendar.badge.plus")
                    }
                }
                if let https = vm.calendarSubscriptionURL(webcal: false) {
                    Button {
                        UIPasteboard.general.string = https.absoluteString
                    } label: {
                        Label("購読URLをコピー", systemImage: "doc.on.doc")
                    }
                    Text(https.absoluteString)
                        .font(.caption2).foregroundStyle(.secondary)
                        .textSelection(.enabled)
                }
            } header: {
                Text("カレンダー連携")
            } footer: {
                Text("出欠予定を iOS カレンダーに購読できます（読み取り専用・自動更新）。")
            }

            Section("その他") {
                Link(destination: URL(string: "\(SupabaseConfig.baseURL)/help")!) {
                    Label("ヘルプ", systemImage: "questionmark.circle")
                }
                Link(destination: URL(string: "\(SupabaseConfig.baseURL)/terms")!) {
                    Label("利用規約", systemImage: "doc.text")
                }
                Link(destination: URL(string: "\(SupabaseConfig.baseURL)/privacy")!) {
                    Label("プライバシーポリシー", systemImage: "hand.raised")
                }
                LabeledContent("バージョン", value: vm.appVersion)
            }

            Section {
                Button("ログアウト", role: .destructive) {
                    Task { await auth.signOut() }
                }
            }
        }
        .navigationTitle("設定")
        .overlay { if vm.isLoading && vm.profile == nil { ProgressView() } }
        .task { await vm.load() }
        .sheet(isPresented: $showingCreateTeam) { CreateTeamView() }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
    }
}
