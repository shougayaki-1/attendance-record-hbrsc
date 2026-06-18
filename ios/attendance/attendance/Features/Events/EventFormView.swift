import SwiftUI
import Combine
import Supabase

@MainActor
final class EventFormViewModel: ObservableObject {
    // 対象組織（管理タブで選択済み。フォーム内では読み取り専用）
    let team: ManageableTeam
    let editingEvent: Event?

    @Published var title = ""
    @Published var eventType = "練習"
    @Published var startAt = Date()
    @Published var hasEnd = false
    @Published var endAt = Date().addingTimeInterval(60 * 60)
    @Published var location = ""
    @Published var locationUrl = ""
    @Published var detail = ""

    @Published var isScheduled = false          // 予約投稿
    @Published var scheduledAt = Date()
    @Published var hasDeadline = false           // 回答期限
    @Published var responseDeadline = Date()
    @Published var allowLateAnswer = false

    @Published var groups: [TeamGroup] = []
    @Published var gradYears: [Int] = []
    @Published var selectedGroupIds: Set<UUID> = []
    @Published var selectedGradYears: Set<Int> = []

    @Published var isSaving = false
    @Published var errorMessage: String?

    let eventTypes = ["練習", "試合", "イベント", "その他"]
    var isEditing: Bool { editingEvent != nil }

    init(team: ManageableTeam, editingEvent: Event?) {
        self.team = team
        self.editingEvent = editingEvent
        if let e = editingEvent {
            title = e.title
            eventType = e.eventType ?? "練習"
            startAt = e.startAt
            if let end = e.endAt { hasEnd = true; endAt = end }
            location = e.location ?? ""
            locationUrl = e.locationUrl ?? ""
            detail = e.description ?? ""
            selectedGroupIds = Set(e.targetGroupIds ?? [])
            selectedGradYears = Set(e.targetGradYears ?? [])
        }
    }

    var canSave: Bool { !title.trimmingCharacters(in: .whitespaces).isEmpty }

    /// 対象候補（グループ・学年）を読み込む。
    func loadTargets() async {
        do {
            groups = try await supabase
                .from("groups").select("id,team_id,name")
                .eq("team_id", value: team.id)
                .order("name", ascending: true)
                .execute().value

            struct GradRow: Decodable { let graduation_year: Int? }
            let rows: [GradRow] = try await supabase
                .from("members").select("graduation_year")
                .eq("team_id", value: team.id)
                .eq("status", value: "active")
                .execute().value
            gradYears = Set(rows.compactMap(\.graduation_year)).sorted()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func save() async -> Bool {
        isSaving = true
        defer { isSaving = false }
        let iso = ISO8601DateFormatter()
        struct Payload: Encodable {
            let teamId: UUID
            let title: String
            let eventType: String
            let startAt: String
            let endAt: String?
            let location: String?
            let locationUrl: String?
            let description: String?
            let scheduledAt: String
            let responseDeadline: String?
            let allowLateAnswer: Bool
            let targetGradYears: [Int]?
            let targetGroupIds: [UUID]?
        }
        func clean(_ s: String) -> String? {
            let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
            return t.isEmpty ? nil : t
        }
        let payload = Payload(
            teamId: team.id,
            title: title.trimmingCharacters(in: .whitespacesAndNewlines),
            eventType: eventType,
            startAt: iso.string(from: startAt),
            endAt: hasEnd ? iso.string(from: endAt) : nil,
            location: clean(location),
            locationUrl: clean(locationUrl),
            description: clean(detail),
            scheduledAt: iso.string(from: isScheduled ? scheduledAt : Date()),
            responseDeadline: hasDeadline ? iso.string(from: responseDeadline) : nil,
            allowLateAnswer: allowLateAnswer,
            targetGradYears: selectedGradYears.isEmpty ? nil : Array(selectedGradYears).sorted(),
            targetGroupIds: selectedGroupIds.isEmpty ? nil : Array(selectedGroupIds)
        )
        do {
            let path = editingEvent.map { "/api/events/\($0.id.uuidString.lowercased())" } ?? "/api/events"
            let method = editingEvent == nil ? "POST" : "PATCH"
            let response: MutationAPIResponse = try await APIClient.send(path, method: method, body: payload)
            if let warning = response.warnings?.first { errorMessage = warning }
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}

struct EventFormView: View {
    @StateObject private var vm: EventFormViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var confirming = false
    var onSaved: () -> Void

    init(team: ManageableTeam, editingEvent: Event? = nil, onSaved: @escaping () -> Void) {
        _vm = StateObject(wrappedValue: EventFormViewModel(team: team, editingEvent: editingEvent))
        self.onSaved = onSaved
    }

    var body: some View {
        NavigationStack {
            Form {
                // 対象組織を常時明示（読み取り専用）
                Section {
                    HStack {
                        Text("対象組織")
                        Spacer()
                        TeamContextChip(id: vm.team.id, name: vm.team.name)
                    }
                }

                Section("基本情報") {
                    TextField("タイトル", text: $vm.title)
                    Picker("種別", selection: $vm.eventType) {
                        ForEach(vm.eventTypes, id: \.self) { Text($0).tag($0) }
                    }
                    DatePicker("開始", selection: $vm.startAt)
                    Toggle("終了時刻を設定", isOn: $vm.hasEnd)
                    if vm.hasEnd { DatePicker("終了", selection: $vm.endAt) }
                }

                Section("場所・詳細") {
                    TextField("場所", text: $vm.location)
                    TextField("地図URL", text: $vm.locationUrl)
                        .keyboardType(.URL).textInputAutocapitalization(.never)
                    TextField("説明", text: $vm.detail, axis: .vertical).lineLimit(3...6)
                }

                Section("対象（未選択なら全員）") {
                    if !vm.gradYears.isEmpty {
                        ForEach(vm.gradYears, id: \.self) { year in
                            Toggle("卒業 \(year) 年", isOn: Binding(
                                get: { vm.selectedGradYears.contains(year) },
                                set: { on in if on { vm.selectedGradYears.insert(year) } else { vm.selectedGradYears.remove(year) } }
                            ))
                        }
                    }
                    ForEach(vm.groups) { group in
                        Toggle(group.name, isOn: Binding(
                            get: { vm.selectedGroupIds.contains(group.id) },
                            set: { on in if on { vm.selectedGroupIds.insert(group.id) } else { vm.selectedGroupIds.remove(group.id) } }
                        ))
                    }
                }

                Section("回答・公開") {
                    Toggle("予約投稿", isOn: $vm.isScheduled)
                    if vm.isScheduled { DatePicker("公開日時", selection: $vm.scheduledAt) }
                    Toggle("回答期限を設定", isOn: $vm.hasDeadline)
                    if vm.hasDeadline { DatePicker("回答期限", selection: $vm.responseDeadline) }
                    Toggle("期限後も回答を許可", isOn: $vm.allowLateAnswer)
                }
            }
            .navigationTitle(vm.isEditing ? "イベント編集" : "イベント作成")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("キャンセル") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(vm.isEditing ? "保存" : "作成") {
                        if vm.isEditing { Task { await commit() } } else { confirming = true }
                    }
                    .disabled(!vm.canSave || vm.isSaving)
                }
            }
            .confirmationDialog(
                "「\(vm.team.name)」にこのイベントを作成しますか？",
                isPresented: $confirming, titleVisibility: .visible
            ) {
                Button("作成する") { Task { await commit() } }
                Button("キャンセル", role: .cancel) {}
            }
            .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
                Button("OK") { vm.errorMessage = nil }
            } message: { Text(vm.errorMessage ?? "") }
            .task { await vm.loadTargets() }
        }
    }

    private func commit() async {
        if await vm.save() {
            onSaved()
            dismiss()
        }
    }
}
