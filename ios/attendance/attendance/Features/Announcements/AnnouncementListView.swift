import SwiftUI
import Combine
import Supabase

@MainActor
final class AnnouncementListViewModel: ObservableObject {
    @Published var announcements: [Announcement] = []
    @Published var readIds: Set<UUID> = []
    @Published var manageableTeams: [ManageableTeam] = []
    @Published var isLoading = false
    @Published var errorMessage: String?

    var unreadCount: Int { announcements.filter { !readIds.contains($0.id) }.count }
    var canCreate: Bool { !manageableTeams.isEmpty }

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

            let (list, reads) = try await (listTask, readsTask)
            self.announcements = list
            self.readIds = Set(reads.map(\.announcement_id))
            await PushManager.shared.setBadgeCount(unreadCount)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func loadManageableTeams() async {
        manageableTeams = (try? await AdminAccess.loadManageableTeams()) ?? []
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
    @State private var showingCreate = false

    var body: some View {
        List(vm.announcements) { item in
            NavigationLink {
                AnnouncementDetailView(announcement: item)
                    .task { await vm.markRead(item) }
            } label: {
                HStack(spacing: 8) {
                    if !vm.readIds.contains(item.id) {
                        Circle().fill(.blue).frame(width: 8, height: 8)
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.title).font(.headline)
                        if let created = item.createdAt {
                            Text(created.formatted(.dateTime.month().day().hour().minute()))
                                .font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
            }
        }
        .navigationTitle("お知らせ")
        .toolbar {
            if vm.canCreate {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showingCreate = true } label: {
                        Label("作成", systemImage: "plus")
                    }
                }
            }
        }
        .sheet(isPresented: $showingCreate) {
            CreateAnnouncementView(teams: vm.manageableTeams) {
                Task { await vm.load() }
            }
        }
        .overlay { if vm.isLoading { ProgressView() } }
        .refreshable { await vm.load() }
        .task {
            await vm.load()
            await vm.loadManageableTeams()
        }
    }
}

struct AnnouncementDetailView: View {
    let announcement: Announcement
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(announcement.title).font(.title2.bold())
                Text(announcement.content).font(.body)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding()
        }
        .navigationTitle("お知らせ")
        .navigationBarTitleDisplayMode(.inline)
    }
}
