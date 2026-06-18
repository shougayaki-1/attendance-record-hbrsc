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
                    }
                }
            } else if !vm.isLoading {
                ContentUnavailableView("管理権限のある組織がありません", systemImage: "lock")
            }
        }
        .navigationTitle("管理")
        .overlay { if vm.isLoading && vm.teams.isEmpty { ProgressView() } }
        .task { await vm.load() }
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
