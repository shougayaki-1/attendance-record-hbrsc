import SwiftUI
import Combine
import Supabase

@MainActor
final class InvitationListViewModel: ObservableObject {
    let team: ManageableTeam
    @Published var invitations: [MemberInvitation] = []
    @Published var memberNames: [UUID: String] = [:]
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var toast: String?

    init(team: ManageableTeam) { self.team = team }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let nowISO = ISO8601DateFormatter().string(from: Date())
            let all: [MemberInvitation] = try await supabase
                .from("member_invitations")
                .select("id,team_id,token,code,pin,role,email,target_member_ids,expires_at,used_at")
                .eq("team_id", value: team.id)
                .gt("expires_at", value: nowISO)
                .order("created_at", ascending: false)
                .execute().value
            // used_at IS NULL（未承認のみ）はクライアント側で絞り込む
            invitations = all.filter { $0.usedAt == nil }

            let ids = Array(Set(invitations.flatMap { $0.targetMemberIds }))
            if !ids.isEmpty {
                let members: [Member] = try await supabase
                    .from("members").select("id,team_id,family_id,name,graduation_year,status")
                    .in("id", values: ids)
                    .execute().value
                memberNames = Dictionary(uniqueKeysWithValues: members.map { ($0.id, $0.name) })
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func names(for invite: MemberInvitation) -> String {
        invite.targetMemberIds.map { memberNames[$0] ?? "不明" }.joined(separator: ", ")
    }

    func inviteURL(_ invite: MemberInvitation) -> URL? {
        URL(string: "\(SupabaseConfig.baseURL)/invite/member/\(invite.token)")
    }

    func regenerateAll() async {
        struct P: Encodable { let p_team_id: UUID; let p_expires_in: String }
        do {
            let r: AdminRPCResult = try await supabase
                .rpc("admin_regenerate_invitations", params: P(p_team_id: team.id, p_expires_in: "30"))
                .execute().value
            toast = "\(r.count ?? 0)件の招待を再生成しました"
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func cancel(_ invite: MemberInvitation) async {
        do {
            try await supabase.from("member_invitations").delete().eq("id", value: invite.id).execute()
            toast = "招待を取り消しました"
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

/// 招待コード一覧。code/PIN を表示し、未連携メンバーの再生成・個別取消・共有を行う。
struct InvitationListView: View {
    @StateObject private var vm: InvitationListViewModel
    @State private var confirm: ConfirmAction?

    init(team: ManageableTeam) {
        _vm = StateObject(wrappedValue: InvitationListViewModel(team: team))
    }

    var body: some View {
        List {
            Section {
                HStack { Text("対象組織"); Spacer(); TeamContextChip(id: vm.team.id, name: vm.team.name) }
            } footer: {
                Text("メンバーはアプリの「連携」からコードとPINを入力して参加します。未連携メンバーの招待を一括再生成できます。")
            }

            if vm.invitations.isEmpty, !vm.isLoading {
                ContentUnavailableView("有効な招待がありません", systemImage: "qrcode")
            }

            ForEach(vm.invitations) { invite in
                InvitationRow(invite: invite, names: vm.names(for: invite), url: vm.inviteURL(invite))
                    .swipeActions(edge: .trailing) {
                        Button(role: .destructive) {
                            confirm = ConfirmAction(
                                title: "この招待を取り消しますか？",
                                buttonTitle: "取り消す", action: { Task { await vm.cancel(invite) } }
                            )
                        } label: { Label("取消", systemImage: "trash") }
                    }
            }
        }
        .navigationTitle("招待コード")
        .overlay { if vm.isLoading && vm.invitations.isEmpty { ProgressView() } }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    confirm = ConfirmAction(
                        title: "未連携メンバーの招待を再生成しますか？",
                        message: "既存の未承認招待は無効になります。",
                        buttonTitle: "再生成", role: nil, action: { Task { await vm.regenerateAll() } }
                    )
                } label: { Label("再生成", systemImage: "arrow.triangle.2.circlepath") }
            }
        }
        .confirmDialog($confirm)
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
        .overlay(alignment: .bottom) { ToastView(message: $vm.toast) }
        .task { await vm.load() }
    }
}

private struct InvitationRow: View {
    let invite: MemberInvitation
    let names: String
    let url: URL?
    @State private var share: InvitationShare?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(names).font(.subheadline).bold()
            HStack(spacing: 16) {
                Label(invite.code ?? "—", systemImage: "number")
                    .font(.system(.body, design: .monospaced))
                Label(invite.pin, systemImage: "lock")
                    .font(.system(.body, design: .monospaced))
            }
            .textSelection(.enabled)
            if let email = invite.email {
                Text(email).font(.caption).foregroundStyle(.secondary)
            }
            if let url {
                HStack {
                    ShareLink(item: url) { Label("リンク", systemImage: "square.and.arrow.up").font(.caption) }
                    Button {
                        if let image = InvitationDocumentGenerator.qrImage(for: url) { share = InvitationShare(items: [image]) }
                    } label: { Label("QR", systemImage: "qrcode").font(.caption) }
                    Button {
                        if let pdf = try? InvitationDocumentGenerator.pdf(teamName: "Attendance", names: names, code: invite.code ?? "—", pin: invite.pin, url: url) {
                            share = InvitationShare(items: [pdf])
                        }
                    } label: { Label("PDF", systemImage: "doc.richtext").font(.caption) }
                }
            }
        }
        .padding(.vertical, 4)
        .sheet(item: $share) { ActivityShareSheet(items: $0.items) }
    }
}

private struct InvitationShare: Identifiable {
    let id = UUID()
    let items: [Any]
}
