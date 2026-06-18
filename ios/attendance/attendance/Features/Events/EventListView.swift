import SwiftUI
import Combine
import Supabase

@MainActor
final class EventListViewModel: ObservableObject {
    @Published var events: [Event] = []
    @Published var teams: [Team] = []
    @Published var selectedTeamId: UUID?   // nil = すべてのチーム
    @Published var showPast = false         // false = 今後 / true = 過去
    @Published var isLoading = false
    @Published var errorMessage: String?

    func teamName(_ id: UUID) -> String { teams.first { $0.id == id }?.name ?? "" }

    /// 所属チーム一覧を取得（行の組織バッジ・絞り込み用）。
    func loadTeams() async {
        do {
            teams = try await supabase
                .from("teams")
                .select("id,name,category,logo_url")
                .order("name", ascending: true)
                .execute()
                .value
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// イベントを取得。今後/過去・チームで絞り込む。閲覧可否は RLS が制御。
    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let nowISO = ISO8601DateFormatter().string(from: .now)
            var query = supabase
                .from("events")
                .select("id,team_id,title,start_at,end_at,location,location_url,description,event_type,target_grad_years,target_group_ids,attachments")

            if let teamId = selectedTeamId {
                query = query.eq("team_id", value: teamId)
            }
            if showPast {
                query = query.lt("start_at", value: nowISO)
            } else {
                query = query.gte("start_at", value: nowISO)
            }

            events = try await query
                .order("start_at", ascending: !showPast) // 今後=昇順 / 過去=降順
                .execute()
                .value
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

struct EventListView: View {
    @StateObject private var vm = EventListViewModel()
    @State private var showingJoin = false

    var body: some View {
        VStack(spacing: 0) {
            Picker("期間", selection: $vm.showPast) {
                Text("今後").tag(false)
                Text("過去").tag(true)
            }
            .pickerStyle(.segmented)
            .padding(.horizontal)
            .padding(.vertical, 8)
            .onChange(of: vm.showPast) { Task { await vm.load() } }

            List {
                if vm.events.isEmpty && !vm.isLoading {
                    ContentUnavailableView {
                        Label(vm.showPast ? "過去の予定はありません" : "予定なし",
                              systemImage: "calendar.badge.checkmark")
                    } description: {
                        if !vm.showPast {
                            Text("チームやお子様がまだ連携されていない場合は、連携コードで参加できます。")
                        }
                    } actions: {
                        if !vm.showPast {
                            Button("コードで連携する") { showingJoin = true }
                                .buttonStyle(.glassProminent)
                        }
                    }
                }
                ForEach(vm.events) { event in
                    NavigationLink(value: event) {
                        EventRow(event: event, teamName: vm.teamName(event.teamId))
                    }
                }
            }
        }
        .sheet(isPresented: $showingJoin) {
            JoinTeamView {
                Task { await vm.loadTeams(); await vm.load() }
            }
        }
        .navigationTitle("イベント")
        .navigationDestination(for: Event.self) { EventDetailView(event: $0) }
        .toolbar {
            if vm.teams.count > 1 {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Picker("チーム", selection: $vm.selectedTeamId) {
                            Text("すべて").tag(UUID?.none)
                            ForEach(vm.teams) { team in
                                Text(team.name).tag(UUID?.some(team.id))
                            }
                        }
                    } label: {
                        Label("チーム", systemImage: "line.3.horizontal.decrease.circle")
                    }
                    .onChange(of: vm.selectedTeamId) { Task { await vm.load() } }
                }
            }
        }
        .overlay { if vm.isLoading { ProgressView() } }
        .refreshable { await vm.load() }
        .task {
            await vm.loadTeams()
            await vm.load()
        }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
    }
}

private struct EventRow: View {
    let event: Event
    let teamName: String
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                if let type = event.eventType {
                    Text(type).font(.caption2.bold())
                        .padding(.horizontal, 6).padding(.vertical, 2)
                        .background(.green.opacity(0.2), in: Capsule())
                }
                Text(event.title).font(.headline)
            }
            Label(event.startAt.formatted(.dateTime.month().day().weekday().hour().minute()),
                  systemImage: "clock")
                .font(.caption).foregroundStyle(.secondary)
            if let loc = event.location {
                Label(loc, systemImage: "mappin.and.ellipse").font(.caption).foregroundStyle(.secondary)
            }
            // 横断表示でもどの組織のイベントか分かるよう組織バッジを表示
            if !teamName.isEmpty {
                TeamBadge(id: event.teamId, name: teamName)
            }
        }
        .padding(.vertical, 2)
    }
}
