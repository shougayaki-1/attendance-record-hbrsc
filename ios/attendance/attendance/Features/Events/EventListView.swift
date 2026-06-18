import SwiftUI
import Combine
import Supabase

@MainActor
final class EventListViewModel: ObservableObject {
    @Published var events: [Event] = []
    @Published var teams: [Team] = []
    @Published var manageableTeams: [ManageableTeam] = []
    @Published var familyMembers: [LinkedFamilyMember] = []
    @Published var familyAttendances: [UUID: [UUID: AttendanceStatus]] = [:]
    @Published var selectedTeamId: UUID?   // nil = すべてのチーム
    @Published var showPast = false         // false = 今後 / true = 過去
    @Published var isLoading = false
    @Published var errorMessage: String?

    func teamName(_ id: UUID) -> String { teams.first { $0.id == id }?.name ?? "" }

    /// 所属チーム一覧を取得（行の組織バッジ・絞り込み用）。
    func loadTeams() async {
        do {
            async let visibleTeams: [Team] = supabase
                .from("teams")
                .select("id,name,category,logo_url")
                .order("name", ascending: true)
                .execute()
                .value
            async let managed = AdminAccess.loadManageableTeams()
            teams = try await visibleTeams
            manageableTeams = (try? await managed) ?? []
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
                .select("id,team_id,title,start_at,end_at,location,location_url,location_address,location_latitude,location_longitude,description,event_type,target_grad_years,target_group_ids,attachments,response_deadline,allow_late_answer")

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
            await loadFamilyAttendances()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func loadFamilyAttendances() async {
        do {
            familyMembers = try await FamilyAttendanceLoader.members()
            let rows = try await FamilyAttendanceLoader.attendances(
                eventIds: events.map(\.id), memberIds: familyMembers.map(\.id)
            )
            familyAttendances = Dictionary(grouping: rows, by: \.eventId).mapValues {
                Dictionary(uniqueKeysWithValues: $0.map { ($0.memberId, $0.status) })
            }
        } catch {
            familyMembers = []
            familyAttendances = [:]
        }
    }

    func answerSummary(for event: Event) -> String? {
        let targets = familyMembers.filter { $0.teamId == event.teamId && FamilyAttendanceLoader.isTarget($0, for: event) }
        guard !targets.isEmpty else { return nil }
        return targets.map { member in
            "\(member.name): \(familyAttendances[event.id]?[member.id]?.label ?? "未回答")"
        }.joined(separator: " / ")
    }
}

struct EventListView: View {
    @StateObject private var vm = EventListViewModel()
    @State private var showingJoin = false
    @State private var createTeam: ManageableTeam?
    @State private var answerEvent: Event?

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
                    VStack(alignment: .leading, spacing: 8) {
                        NavigationLink(value: event) {
                            EventRow(event: event, teamName: vm.teamName(event.teamId))
                        }
                        if let summary = vm.answerSummary(for: event) {
                            HStack {
                                Text(summary).font(.caption).foregroundStyle(.secondary).lineLimit(2)
                                Spacer()
                                Button("回答") { answerEvent = event }.buttonStyle(.bordered)
                            }
                        }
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
            ToolbarItem(placement: .topBarTrailing) {
                if vm.manageableTeams.count == 1, let team = vm.manageableTeams.first {
                    Button { createTeam = team } label: { Label("イベントを作成", systemImage: "plus") }
                } else if vm.manageableTeams.count > 1 {
                    Menu {
                        ForEach(vm.manageableTeams) { team in
                            Button(team.name) { createTeam = team }
                        }
                    } label: { Label("イベントを作成", systemImage: "plus") }
                }
            }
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
        .sheet(item: $createTeam) { team in
            EventFormView(team: team) { Task { await vm.load() } }
        }
        .sheet(item: $answerEvent) { event in
            AttendanceResponseSheet(event: event) { Task { await vm.loadFamilyAttendances() } }
        }
        .overlay { if vm.isLoading { ProgressView() } }
        .refreshable { await vm.load() }
        .onReceive(NotificationCenter.default.publisher(for: .eventsDidChange)) { _ in Task { await vm.load() } }
        .onReceive(NotificationCenter.default.publisher(for: .appDataShouldRefresh)) { _ in Task { await vm.load() } }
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
