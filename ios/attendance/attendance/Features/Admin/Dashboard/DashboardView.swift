import SwiftUI
import Charts
import Combine
import Supabase

@MainActor
final class DashboardViewModel: ObservableObject {
    let team: ManageableTeam

    @Published var members: [Member] = []
    @Published var stats: TeamStatsResponse = .empty
    @Published var selectedGraduationYear: Int?
    @Published var selectedMemberId: UUID?
    @Published var isLoading = false
    @Published var errorMessage: String?

    init(team: ManageableTeam) { self.team = team }

    var graduationYears: [Int] {
        Array(Set(members.compactMap(\.graduationYear))).sorted()
    }

    var filteredMembers: [Member] {
        guard let year = selectedGraduationYear else { return members }
        return members.filter { $0.graduationYear == year }
    }

    func loadMembers() async {
        do {
            members = try await supabase.from("members")
                .select("id,team_id,family_id,name,graduation_year,status")
                .eq("team_id", value: team.id)
                .eq("status", value: "active")
                .order("graduation_year", ascending: true)
                .order("name", ascending: true)
                .execute().value
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func loadStats() async {
        struct Params: Encodable {
            let p_team_id: UUID
            let p_since: String
            let p_graduation_year: Int?
            let p_member_id: UUID?
        }
        isLoading = true
        defer { isLoading = false }
        do {
            let since = Calendar.current.date(byAdding: .month, value: -6, to: .now) ?? .now
            stats = try await supabase.rpc("get_team_stats", params: Params(
                p_team_id: team.id,
                p_since: ISO8601DateFormatter().string(from: since),
                p_graduation_year: selectedGraduationYear,
                p_member_id: selectedMemberId
            )).execute().value
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func selectGraduationYear(_ year: Int?) {
        selectedGraduationYear = year
        if let selectedMemberId,
           !filteredMembers.contains(where: { $0.id == selectedMemberId }) {
            self.selectedMemberId = nil
        }
    }

    func gradeLabel(_ graduationYear: Int) -> String {
        let now = Date()
        let components = Calendar(identifier: .gregorian).dateComponents([.year, .month], from: now)
        let fiscalYear = (components.year ?? graduationYear) - ((components.month ?? 4) < 4 ? 1 : 0)
        return GradeLabel.label(forOffset: graduationYear - fiscalYear)
    }
}

struct DashboardView: View {
    @StateObject private var vm: DashboardViewModel

    init(team: ManageableTeam) {
        _vm = StateObject(wrappedValue: DashboardViewModel(team: team))
    }

    private var filterKey: String {
        "\(vm.selectedGraduationYear.map(String.init) ?? "all")-\(vm.selectedMemberId?.uuidString ?? "all")"
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 20) {
                TeamContextChip(id: vm.team.id, name: vm.team.name)

                filters
                summaryCards

                if vm.stats.events.isEmpty && !vm.isLoading {
                    ContentUnavailableView(
                        "集計対象のイベントがありません",
                        systemImage: "chart.xyaxis.line",
                        description: Text("直近6か月のイベントが表示されます。")
                    )
                } else {
                    attendanceTrend
                    eventTypes
                    ranking
                }
            }
            .padding()
        }
        .navigationTitle("統計")
        .overlay { if vm.isLoading && vm.stats.events.isEmpty { ProgressView() } }
        .refreshable { await vm.loadStats() }
        .task {
            await vm.loadMembers()
            await vm.loadStats()
        }
        .task(id: filterKey) {
            guard !vm.members.isEmpty else { return }
            await vm.loadStats()
        }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
    }

    private var filters: some View {
        VStack(alignment: .leading, spacing: 12) {
            Label("表示条件", systemImage: "line.3.horizontal.decrease.circle")
                .font(.headline)
            if vm.team.category == "school" {
                Picker("学年", selection: Binding(
                    get: { vm.selectedGraduationYear },
                    set: { vm.selectGraduationYear($0) }
                )) {
                    Text("全学年").tag(Int?.none)
                    ForEach(vm.graduationYears, id: \.self) { year in
                        Text(vm.gradeLabel(year)).tag(Int?.some(year))
                    }
                }
            }
            Picker("メンバー", selection: $vm.selectedMemberId) {
                Text("全員").tag(UUID?.none)
                ForEach(vm.filteredMembers) { member in
                    Text(member.name).tag(UUID?.some(member.id))
                }
            }
        }
        .padding()
        .background(.background, in: RoundedRectangle(cornerRadius: 16))
    }

    private var summaryCards: some View {
        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
            MetricCard(title: "出席率", value: "\(vm.stats.overallRate)%", icon: "percent", color: .blue)
            MetricCard(title: "イベント", value: "\(vm.stats.eventCount)件", icon: "calendar", color: .green)
            MetricCard(title: "対象者", value: "\(vm.stats.memberCount)人", icon: "person.2", color: .orange)
            MetricCard(
                title: "出席回答",
                value: "\(vm.stats.overallPresent) / \(vm.stats.overallTotal)",
                icon: "checkmark.circle", color: .purple
            )
        }
    }

    private var attendanceTrend: some View {
        StatsCard(title: "出席率の推移", subtitle: "直近6か月・イベントごとの出席率") {
            ScrollView(.horizontal) {
                Chart(vm.stats.events) { event in
                    LineMark(
                        x: .value("日付", event.startAt),
                        y: .value("出席率", event.rate)
                    )
                    .foregroundStyle(.blue)
                    .lineStyle(StrokeStyle(lineWidth: 3))
                    PointMark(
                        x: .value("日付", event.startAt),
                        y: .value("出席率", event.rate)
                    )
                    .foregroundStyle(.blue)
                }
                .chartYScale(domain: 0...100)
                .chartYAxis { AxisMarks(position: .leading) { AxisGridLine(); AxisValueLabel() } }
                .frame(width: max(340, CGFloat(vm.stats.events.count) * 62), height: 240)
                .accessibilityLabel("イベントごとの出席率推移")
            }
        }
    }

    private var eventTypes: some View {
        StatsCard(title: "活動内容", subtitle: "イベント種別の内訳") {
            Chart(vm.stats.eventTypes) { item in
                BarMark(
                    x: .value("件数", item.count),
                    y: .value("種別", item.name)
                )
                .foregroundStyle(.green.gradient)
                .annotation(position: .trailing) { Text("\(item.count)").font(.caption) }
            }
            .frame(height: max(140, CGFloat(vm.stats.eventTypes.count) * 44))
            .accessibilityLabel("イベント種別ごとの件数")
        }
    }

    private var ranking: some View {
        StatsCard(title: "出席数ランキング", subtitle: "上位10名") {
            Chart(vm.stats.ranking) { item in
                BarMark(
                    x: .value("出席数", item.presentCount),
                    y: .value("名前", item.name)
                )
                .foregroundStyle(.orange.gradient)
                .annotation(position: .trailing) { Text("\(item.presentCount)").font(.caption) }
            }
            .frame(height: max(180, CGFloat(vm.stats.ranking.count) * 42))
            .accessibilityLabel("メンバー別の出席数ランキング")
        }
    }
}

private struct MetricCard: View {
    let title: String
    let value: String
    let icon: String
    let color: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(title, systemImage: icon).font(.caption).foregroundStyle(.secondary)
            Text(value).font(.title2.bold()).foregroundStyle(color)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .background(.background, in: RoundedRectangle(cornerRadius: 16))
        .accessibilityElement(children: .combine)
    }
}

private struct StatsCard<Content: View>: View {
    let title: String
    let subtitle: String
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title).font(.headline)
            Text(subtitle).font(.caption).foregroundStyle(.secondary)
            content
        }
        .padding()
        .background(.background, in: RoundedRectangle(cornerRadius: 16))
    }
}
