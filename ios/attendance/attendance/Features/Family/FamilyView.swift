import SwiftUI
import Combine
import Supabase

@MainActor
final class FamilyViewModel: ObservableObject {
    @Published var family: Family?
    @Published var children: [Member] = []
    @Published var teamsById: [UUID: String] = [:]
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var inviteURL: URL?

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let families: [Family] = try await supabase
                .from("families")
                .select("id,name,owner_id,additional_emails")
                .execute().value
            guard let fam = families.first else { self.family = nil; self.children = []; return }
            self.family = fam

            self.children = try await supabase
                .from("members")
                .select("id,team_id,family_id,name,graduation_year,status")
                .eq("family_id", value: fam.id)
                .order("name", ascending: true)
                .execute().value

            // 子供の所属チーム名を取得（バッジ表示用）
            let teams: [Team] = try await supabase
                .from("teams").select("id,name,category,logo_url").execute().value
            self.teamsById = Dictionary(uniqueKeysWithValues: teams.map { ($0.id, $0.name) })
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func unlink(_ member: Member) async {
        do {
            let result: RPCResult = try await supabase
                .rpc("unlink_member", params: ["p_member_id": member.id])
                .execute().value
            if result.success { await load() }
            else { errorMessage = result.message ?? "解除に失敗しました" }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func rename(to name: String) async {
        guard let family else { return }
        struct Payload: Encodable { let name: String }
        do {
            try await supabase.from("families").update(Payload(name: name)).eq("id", value: family.id).execute()
            await load()
        } catch { errorMessage = error.localizedDescription }
    }

    /// パートナー招待リンクを生成（family_invitations に token を発行）。
    func createInviteLink() async {
        guard let family else { return }
        let token = UUID().uuidString
        struct Payload: Encodable { let family_id: UUID; let token: String }
        do {
            try await supabase.from("family_invitations")
                .insert(Payload(family_id: family.id, token: token)).execute()
            inviteURL = URL(string: "\(SupabaseConfig.baseURL)/invite/family/\(token)")
        } catch { errorMessage = error.localizedDescription }
    }

    func addEmail(_ email: String) async {
        guard let family else { return }
        let trimmed = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        var emails = family.additionalEmails ?? []
        guard !emails.contains(trimmed) else { return }
        emails.append(trimmed)
        await updateEmails(emails)
    }

    func removeEmail(_ email: String) async {
        guard let family else { return }
        let emails = (family.additionalEmails ?? []).filter { $0 != email }
        await updateEmails(emails)
    }

    private func updateEmails(_ emails: [String]) async {
        guard let family else { return }
        struct Payload: Encodable { let additional_emails: [String] }
        do {
            try await supabase.from("families").update(Payload(additional_emails: emails)).eq("id", value: family.id).execute()
            await load()
        } catch { errorMessage = error.localizedDescription }
    }
}

struct FamilyView: View {
    @StateObject private var vm = FamilyViewModel()
    @State private var showingJoin = false
    @State private var showingRename = false
    @State private var newName = ""
    @State private var newEmail = ""

    var body: some View {
        List {
            Section("連携中のメンバー") {
                if vm.children.isEmpty {
                    Text("連携中のメンバーはいません").foregroundStyle(.secondary)
                }
                ForEach(vm.children) { child in
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(child.name)
                            TeamBadge(id: child.teamId, name: vm.teamsById[child.teamId] ?? "—")
                        }
                        Spacer()
                    }
                    .swipeActions {
                        Button("解除", role: .destructive) { Task { await vm.unlink(child) } }
                    }
                }
                Button {
                    showingJoin = true
                } label: {
                    Label("コードで連携を追加", systemImage: "plus.circle")
                }
            }

            Section("家族グループ") {
                LabeledContent("グループ名", value: vm.family?.name ?? "—")
                Button("グループ名を変更") {
                    newName = vm.family?.name ?? ""
                    showingRename = true
                }
                Button {
                    Task { await vm.createInviteLink() }
                } label: {
                    Label("パートナーを招待（リンク作成）", systemImage: "person.badge.plus")
                }
                if let url = vm.inviteURL {
                    ShareLink(item: url) {
                        Label("招待リンクを共有", systemImage: "square.and.arrow.up")
                    }
                }
            }

            Section {
                ForEach(vm.family?.additionalEmails ?? [], id: \.self) { email in
                    Text(email)
                        .swipeActions {
                            Button("削除", role: .destructive) { Task { await vm.removeEmail(email) } }
                        }
                }
                HStack {
                    TextField("通知先メールを追加", text: $newEmail)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                    Button("追加") {
                        Task { await vm.addEmail(newEmail); newEmail = "" }
                    }
                    .disabled(newEmail.isEmpty)
                }
            } header: {
                Text("通知先メール（アカウント不要）")
            }
        }
        .navigationTitle("家族・連携")
        .overlay { if vm.isLoading && vm.family == nil { ProgressView() } }
        .task { await vm.load() }
        .sheet(isPresented: $showingJoin) {
            JoinTeamView { Task { await vm.load() } }
        }
        .alert("グループ名を変更", isPresented: $showingRename) {
            TextField("グループ名", text: $newName)
            Button("保存") { Task { await vm.rename(to: newName) } }
            Button("キャンセル", role: .cancel) {}
        }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
    }
}
