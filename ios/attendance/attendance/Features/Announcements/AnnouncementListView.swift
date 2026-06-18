import SwiftUI
import Combine
import Supabase

@MainActor
final class AnnouncementListViewModel: ObservableObject {
    @Published var announcements: [Announcement] = []
    @Published var readIds: Set<UUID> = []
    @Published var teamsById: [UUID: String] = [:]
    @Published var isLoading = false
    @Published var errorMessage: String?

    var unreadCount: Int { announcements.filter { !readIds.contains($0.id) }.count }
    func teamName(_ id: UUID) -> String { teamsById[id] ?? "" }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            // 閲覧可否は RLS(view_announcements_securely) が制御
            async let listTask: [Announcement] = supabase
                .from("announcements")
                .select("id,team_id,title,content,importance,scheduled_at,created_at")
                .order("created_at", ascending: false)
                .execute().value

            struct ReadRow: Decodable { let announcement_id: UUID }
            async let readsTask: [ReadRow] = supabase
                .from("announcement_reads")
                .select("announcement_id")
                .execute().value

            async let teamsTask: [Team] = supabase
                .from("teams").select("id,name,category,logo_url").execute().value

            let (list, reads, teams) = try await (listTask, readsTask, teamsTask)
            self.announcements = list
            self.readIds = Set(reads.map(\.announcement_id))
            self.teamsById = Dictionary(uniqueKeysWithValues: teams.map { ($0.id, $0.name) })
            await PushManager.shared.setBadgeCount(unreadCount)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// 既読化（Web の markAnnouncementAsRead 相当）。
    func markRead(_ announcement: Announcement) async {
        guard let userId = try? await supabase.auth.session.user.id else { return }
        guard !readIds.contains(announcement.id) else { return }
        struct Payload: Encodable { let announcement_id: UUID; let user_id: UUID }
        do {
            try await supabase
                .from("announcement_reads")
                .upsert(Payload(announcement_id: announcement.id, user_id: userId),
                        onConflict: "announcement_id,user_id")
                .execute()
            readIds.insert(announcement.id)
            await PushManager.shared.setBadgeCount(unreadCount)
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

struct AnnouncementListView: View {
    @StateObject private var vm = AnnouncementListViewModel()

    var body: some View {
        List(vm.announcements) { item in
            NavigationLink {
                AnnouncementDetailView(announcement: item, onChanged: { Task { await vm.load() } })
                    .task { await vm.markRead(item) }
            } label: {
                HStack(spacing: 8) {
                    if !vm.readIds.contains(item.id) {
                        Circle().fill(.blue).frame(width: 8, height: 8)
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 6) {
                            if item.importance == "high" {
                                Image(systemName: "exclamationmark.circle.fill").foregroundStyle(.red)
                            }
                            Text(item.title).font(.headline)
                        }
                        if let created = item.createdAt {
                            Text(created.formatted(.dateTime.month().day().hour().minute()))
                                .font(.caption).foregroundStyle(.secondary)
                        }
                        TeamBadge(id: item.teamId, name: vm.teamName(item.teamId))
                    }
                }
            }
        }
        .navigationTitle("お知らせ")
        .overlay { if vm.isLoading { ProgressView() } }
        .refreshable { await vm.load() }
        .task { await vm.load() }
    }
}

@MainActor
final class AnnouncementDetailViewModel: ObservableObject {
    @Published var manageTeam: ManageableTeam?   // 管理可能なら対象組織が入る
    @Published var readStats: ReadStats = .empty
    @Published var errorMessage: String?
    let announcement: Announcement

    init(announcement: Announcement) { self.announcement = announcement }

    func loadPermission() async {
        let teams = (try? await AdminAccess.loadManageableTeams()) ?? []
        manageTeam = teams.first { $0.id == announcement.teamId }
        if manageTeam != nil {
            if let stats: [ReadStats] = try? await supabase
                .rpc("get_announcement_read_stats", params: ["p_announcement_id": announcement.id])
                .execute().value {
                readStats = stats.first ?? .empty
            }
        }
    }

    func delete() async -> Bool {
        do {
            let _: MutationAPIResponse = try await APIClient.send(
                "/api/announcements/\(announcement.id.uuidString.lowercased())",
                method: "DELETE",
                body: Optional<EmptyAPIRequest>.none
            )
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}

struct AnnouncementDetailView: View {
    @StateObject private var vm: AnnouncementDetailViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var editing = false
    @State private var confirmingDelete = false
    var onChanged: () -> Void

    init(announcement: Announcement, onChanged: @escaping () -> Void) {
        _vm = StateObject(wrappedValue: AnnouncementDetailViewModel(announcement: announcement))
        self.onChanged = onChanged
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if vm.announcement.importance == "high" {
                    Label("重要", systemImage: "exclamationmark.circle.fill")
                        .font(.caption.bold()).foregroundStyle(.red)
                }
                Text(vm.announcement.title).font(.title2.bold())
                MarkdownText(text: vm.announcement.content)

                if vm.manageTeam != nil {
                    Divider()
                    Label("既読 \(vm.readStats.read) / \(vm.readStats.total)", systemImage: "eye")
                        .font(.caption).foregroundStyle(.secondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding()
        }
        .navigationTitle("お知らせ")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if let team = vm.manageTeam {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Button { editing = true } label: { Label("編集", systemImage: "pencil") }
                        Button(role: .destructive) { confirmingDelete = true } label: {
                            Label("削除", systemImage: "trash")
                        }
                    } label: {
                        Image(systemName: "ellipsis.circle")
                    }
                    .accessibilityLabel("管理（\(team.name)）")
                }
            }
        }
        .sheet(isPresented: $editing) {
            if let team = vm.manageTeam {
                AnnouncementFormView(team: team, editing: vm.announcement) {
                    onChanged(); dismiss()
                }
            }
        }
        .confirmationDialog(
            "「\(vm.manageTeam?.name ?? "")」のこのお知らせを削除しますか？",
            isPresented: $confirmingDelete, titleVisibility: .visible
        ) {
            Button("削除する", role: .destructive) {
                Task { if await vm.delete() { onChanged(); dismiss() } }
            }
            Button("キャンセル", role: .cancel) {}
        }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
        .task { await vm.loadPermission() }
    }
}
