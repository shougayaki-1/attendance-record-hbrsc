import SwiftUI
import Combine

@MainActor
final class AdminHomeViewModel: ObservableObject {
    @Published var teams: [ManageableTeam] = []
    @Published var selectedTeamId: UUID?
    @Published var isLoading = false

    var selectedTeam: ManageableTeam? { teams.first { $0.id == selectedTeamId } }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        teams = (try? await AdminAccess.loadManageableTeams()) ?? []
        if selectedTeamId == nil || !teams.contains(where: { $0.id == selectedTeamId }) {
            selectedTeamId = teams.first?.id
        }
    }
}

/// 管理タブ。作成系の操作は必ずここで「対象組織」を明示した状態で行う（誤爆防止）。
struct AdminHomeView: View {
    @StateObject private var vm = AdminHomeViewModel()
    @State private var showingEvent = false
    @State private var showingAnnouncement = false
    @State private var showingCreateTeam = false

    var body: some View {
        List {
            if let team = vm.selectedTeam {
                Section {
                    if vm.teams.count > 1 {
                        Picker("管理対象の組織", selection: $vm.selectedTeamId) {
                            ForEach(vm.teams) { Text($0.name).tag(UUID?.some($0.id)) }
                        }
                    }
                    HStack {
                        Text("操作中の組織")
                        Spacer()
                        TeamContextChip(id: team.id, name: team.name)
                    }
                } header: {
                    Text("組織")
                } footer: {
                    Text("作成は選択中の組織に対して行われます。複数組織を管理している場合は上で切り替えてください。")
                }

                Section("作成") {
                    Button { showingEvent = true } label: {
                        Label("イベントを作成", systemImage: "calendar.badge.plus")
                    }
                    Button { showingAnnouncement = true } label: {
                        Label("お知らせを作成", systemImage: "megaphone")
                    }
                }

                Section("分析") {
                    NavigationLink {
                        DashboardView(team: team)
                    } label: {
                        Label("統計ダッシュボード", systemImage: "chart.xyaxis.line")
                    }
                }

                // メンバー/招待の管理は owner/admin のみ（RLS manage_members と一致）。
                if team.canManageMembers {
                    Section("管理") {
                        NavigationLink {
                            MemberListView(team: team)
                        } label: {
                            Label("メンバー管理", systemImage: "person.2.badge.gearshape")
                        }
                        NavigationLink {
                            InvitationListView(team: team)
                        } label: {
                            Label("招待コード", systemImage: "qrcode")
                        }
                        NavigationLink {
                            TemplateManagerView(team: team)
                        } label: {
                            Label("雛形管理", systemImage: "doc.on.doc")
                        }
                        NavigationLink {
                            TeamSettingsView(team: team)
                        } label: {
                            Label("チーム設定", systemImage: "gearshape.2")
                        }
                    }
                }
            } else if !vm.isLoading {
                ContentUnavailableView {
                    Label("管理する組織がありません", systemImage: "building.2")
                } description: {
                    Text("新しい組織を作成すると、イベントやメンバーを管理できます。")
                } actions: {
                    Button("組織を作成") { showingCreateTeam = true }
                        .buttonStyle(.borderedProminent)
                }
            }
        }
        .navigationTitle("管理")
        .overlay { if vm.isLoading && vm.teams.isEmpty { ProgressView() } }
        .task { await vm.load() }
        .onReceive(NotificationCenter.default.publisher(for: .teamsDidChange)) { _ in
            Task { await vm.load() }
        }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { showingCreateTeam = true } label: { Label("組織を作成", systemImage: "plus") }
            }
        }
        .sheet(isPresented: $showingCreateTeam) { CreateTeamView() }
        .sheet(isPresented: $showingEvent) {
            if let team = vm.selectedTeam {
                EventFormView(team: team) {}
            }
        }
        .sheet(isPresented: $showingAnnouncement) {
            if let team = vm.selectedTeam {
                AnnouncementFormView(team: team) {}
            }
        }
    }
}
