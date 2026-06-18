import SwiftUI
import Combine
import Supabase

private struct FamilyUserDTO: Codable, Identifiable, Hashable {
    let id: UUID
    let name: String?
    let email: String?
    let avatarUrl: String?
}

private struct FamilyChildDTO: Codable, Identifiable, Hashable {
    let id: UUID
    let name: String
    let avatarUrl: String?
    let teamId: UUID
    let teamName: String
}

private struct FamilyDTO: Codable {
    let id: UUID
    let name: String?
    let ownerId: UUID?
    let additionalEmails: [String]
    let users: [FamilyUserDTO]
    let children: [FamilyChildDTO]
}

private struct FamilyMutationResponse: Decodable { let success: Bool }

@MainActor
final class FamilyViewModel: ObservableObject {
    @Published fileprivate var family: FamilyDTO?
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var message: String?
    @Published var inviteURL: URL?
    private var currentUserId: UUID?
    var isOwner: Bool { family?.ownerId == currentUserId }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            currentUserId = try? await supabase.auth.session.user.id
            struct Response: Decodable { let family: FamilyDTO? }
            let response: Response = try await APIClient.send("/api/family", method: "GET", body: Optional<EmptyAPIRequest>.none)
            family = response.family
        } catch { errorMessage = error.localizedDescription }
    }

    func create() async { await request("POST", body: Optional<EmptyAPIRequest>.none, success: "家族グループを作成しました") }

    func mutate<T: Encodable>(_ body: T, success: String) async {
        await request("PATCH", body: body, success: success)
    }

    func deleteFamily() async { await request("DELETE", body: Optional<EmptyAPIRequest>.none, success: "家族グループを削除しました") }

    private func request<T: Encodable>(_ method: String, body: T?, success: String) async {
        do {
            let _: FamilyMutationResponse = try await APIClient.send("/api/family", method: method, body: body)
            message = success
            await load()
        } catch { errorMessage = error.localizedDescription }
    }

    func createInviteLink() async {
        struct Payload: Encodable { let action = "createInvite" }
        struct Response: Decodable { let success: Bool; let invitePath: String }
        do {
            let response: Response = try await APIClient.send("/api/family", method: "PATCH", body: Payload())
            inviteURL = URL(string: "\(SupabaseConfig.baseURL)\(response.invitePath)")
        } catch { errorMessage = error.localizedDescription }
    }
}

struct FamilyView: View {
    @StateObject private var vm = FamilyViewModel()
    @State private var showingJoin = false
    @State private var showingRename = false
    @State private var newName = ""
    @State private var newEmail = ""
    @State private var transferTarget: UUID?
    @State private var confirm: ConfirmAction?

    var body: some View {
        List {
            if let family = vm.family {
                Section("連携中のメンバー") {
                    if family.children.isEmpty { Text("連携中のメンバーはいません").foregroundStyle(.secondary) }
                    ForEach(family.children) { child in
                        VStack(alignment: .leading) { Text(child.name); TeamBadge(id: child.teamId, name: child.teamName) }
                            .swipeActions {
                                if vm.isOwner {
                                    Button("解除", role: .destructive) {
                                        struct P: Encodable { let action = "unlinkMember"; let memberId: UUID }
                                        Task { await vm.mutate(P(memberId: child.id), success: "連携を解除しました") }
                                    }
                                }
                            }
                    }
                    Button { showingJoin = true } label: { Label("コードで連携を追加", systemImage: "plus.circle") }
                }

                Section("家族グループ") {
                    LabeledContent("グループ名", value: family.name ?? "—")
                    if vm.isOwner {
                        Button("グループ名を変更") { newName = family.name ?? ""; showingRename = true }
                        Button { Task { await vm.createInviteLink() } } label: {
                            Label("パートナーを招待", systemImage: "person.badge.plus")
                        }
                        if let url = vm.inviteURL { ShareLink(item: url) { Label("招待リンクを共有", systemImage: "square.and.arrow.up") } }
                    }
                }

                Section("アプリ共有ユーザー") {
                    ForEach(family.users) { user in
                        HStack {
                            VStack(alignment: .leading) { Text(user.name ?? "名前未設定"); Text(user.email ?? "").font(.caption).foregroundStyle(.secondary) }
                            Spacer()
                            if user.id == family.ownerId { Text("代表者").font(.caption).foregroundStyle(.blue) }
                        }
                        .swipeActions {
                            if vm.isOwner && user.id != family.ownerId {
                                Button("削除", role: .destructive) {
                                    struct P: Encodable { let action = "removeUser"; let userId: UUID }
                                    Task { await vm.mutate(P(userId: user.id), success: "共有ユーザーを削除しました") }
                                }
                            }
                        }
                    }
                    if vm.isOwner && family.users.count > 1 {
                        Picker("代表者を譲渡", selection: $transferTarget) {
                            Text("選択してください").tag(UUID?.none)
                            ForEach(family.users.filter { $0.id != family.ownerId }) { Text($0.name ?? $0.email ?? "ユーザー").tag(UUID?.some($0.id)) }
                        }
                        Button("選択したユーザーへ譲渡") {
                            guard let id = transferTarget else { return }
                            struct P: Encodable { let action = "transfer"; let userId: UUID }
                            Task { await vm.mutate(P(userId: id), success: "代表者を譲渡しました") }
                        }.disabled(transferTarget == nil)
                    }
                }

                if vm.isOwner {
                    Section("通知先メール（アカウント不要）") {
                        ForEach(family.additionalEmails, id: \.self) { email in
                            Text(email).swipeActions {
                                Button("削除", role: .destructive) {
                                    struct P: Encodable { let action = "removeEmail"; let email: String }
                                    Task { await vm.mutate(P(email: email), success: "通知先を削除しました") }
                                }
                            }
                        }
                        HStack {
                            TextField("メールを追加", text: $newEmail).keyboardType(.emailAddress).textInputAutocapitalization(.never)
                            Button("追加") {
                                struct P: Encodable { let action = "addEmail"; let email: String }
                                Task { await vm.mutate(P(email: newEmail), success: "通知先を追加しました"); newEmail = "" }
                            }.disabled(!newEmail.contains("@"))
                        }
                    }
                    Section {
                        Button("家族グループを削除", role: .destructive) {
                            confirm = ConfirmAction(title: "家族グループを削除しますか？", message: "子どもとの連携も解除されます。", buttonTitle: "削除", action: { Task { await vm.deleteFamily() } })
                        }
                    }
                } else {
                    Section { Button("この家族から脱退", role: .destructive) {
                        struct P: Encodable { let action = "leave" }
                        Task { await vm.mutate(P(), success: "家族グループから脱退しました") }
                    } }
                }
            } else if !vm.isLoading {
                ContentUnavailableView("家族グループがありません", systemImage: "house")
                Button("グループのみ作成") { Task { await vm.create() } }
                Button("コードでメンバーと連携") { showingJoin = true }
            }
        }
        .navigationTitle("家族・連携").overlay { if vm.isLoading { ProgressView() } }.task { await vm.load() }
        .sheet(isPresented: $showingJoin) { JoinTeamView { Task { await vm.load() } } }
        .alert("グループ名を変更", isPresented: $showingRename) {
            TextField("グループ名", text: $newName)
            Button("保存") { struct P: Encodable { let action = "rename"; let name: String }; Task { await vm.mutate(P(name: newName), success: "名前を変更しました") } }
            Button("キャンセル", role: .cancel) {}
        }
        .confirmDialog($confirm)
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) { Button("OK") { vm.errorMessage = nil } } message: { Text(vm.errorMessage ?? "") }
        .overlay(alignment: .bottom) { ToastView(message: $vm.message) }
    }
}
