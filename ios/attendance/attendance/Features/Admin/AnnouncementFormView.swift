import SwiftUI
import Combine
import Supabase

@MainActor
final class AnnouncementFormViewModel: ObservableObject {
    let team: ManageableTeam
    let editing: Announcement?

    @Published var title = ""
    @Published var content = ""
    @Published var isImportant = false
    @Published var isScheduled = false
    @Published var scheduledAt = Date()

    @Published var groups: [TeamGroup] = []
    @Published var gradYears: [Int] = []
    @Published var selectedGroupIds: Set<UUID> = []
    @Published var selectedGradYears: Set<Int> = []

    @Published var templates: [AnnouncementTemplate] = []

    @Published var isSaving = false
    @Published var errorMessage: String?

    var isEditing: Bool { editing != nil }

    init(team: ManageableTeam, editing: Announcement?) {
        self.team = team
        self.editing = editing
        if let a = editing {
            title = a.title
            content = a.content
            isImportant = (a.importance == "high")
        }
    }

    var canSave: Bool {
        !title.trimmingCharacters(in: .whitespaces).isEmpty
            && !content.trimmingCharacters(in: .whitespaces).isEmpty
    }

    func loadTargets() async {
        do {
            groups = try await supabase
                .from("groups").select("id,team_id,name")
                .eq("team_id", value: team.id).order("name", ascending: true)
                .execute().value
            struct GradRow: Decodable { let graduation_year: Int? }
            let rows: [GradRow] = try await supabase
                .from("members").select("graduation_year")
                .eq("team_id", value: team.id).eq("status", value: "active")
                .execute().value
            gradYears = Set(rows.compactMap(\.graduation_year)).sorted()

            templates = try await supabase
                .from("announcement_templates")
                .select("id,team_id,title,content")
                .eq("team_id", value: team.id)
                .order("title", ascending: true)
                .execute().value
        } catch { errorMessage = error.localizedDescription }
    }

    /// お知らせ雛形を適用（タイトル・本文を流し込む）。
    func applyTemplate(_ tpl: AnnouncementTemplate) {
        title = tpl.title
        content = tpl.content
    }

    func save() async -> Bool {
        isSaving = true
        defer { isSaving = false }
        let iso = ISO8601DateFormatter()
        struct Payload: Encodable {
            let teamId: UUID
            let title: String
            let content: String
            let importance: String
            let scheduledAt: String
            let targetGradYears: [Int]?
            let targetGroupIds: [UUID]?
        }
        let payload = Payload(
            teamId: team.id,
            title: title.trimmingCharacters(in: .whitespacesAndNewlines),
            content: content.trimmingCharacters(in: .whitespacesAndNewlines),
            importance: isImportant ? "high" : "normal",
            scheduledAt: iso.string(from: isScheduled ? scheduledAt : Date()),
            targetGradYears: selectedGradYears.isEmpty ? nil : Array(selectedGradYears).sorted(),
            targetGroupIds: selectedGroupIds.isEmpty ? nil : Array(selectedGroupIds)
        )
        do {
            let path = editing.map { "/api/announcements/\($0.id.uuidString.lowercased())" } ?? "/api/announcements"
            let method = editing == nil ? "POST" : "PATCH"
            let response: MutationAPIResponse = try await APIClient.send(path, method: method, body: payload)
            if let warning = response.warnings?.first { errorMessage = warning }
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}

struct AnnouncementFormView: View {
    @StateObject private var vm: AnnouncementFormViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var confirming = false
    var onSaved: () -> Void

    init(team: ManageableTeam, editing: Announcement? = nil, onSaved: @escaping () -> Void) {
        _vm = StateObject(wrappedValue: AnnouncementFormViewModel(team: team, editing: editing))
        self.onSaved = onSaved
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack {
                        Text("対象組織")
                        Spacer()
                        TeamContextChip(id: vm.team.id, name: vm.team.name)
                    }
                    if !vm.templates.isEmpty {
                        Menu {
                            ForEach(vm.templates) { tpl in
                                Button(tpl.title) { vm.applyTemplate(tpl) }
                            }
                        } label: {
                            Label("雛形から入力", systemImage: "doc.on.doc")
                        }
                    }
                }
                Section {
                    TextField("タイトル", text: $vm.title)
                    TextField("本文", text: $vm.content, axis: .vertical).lineLimit(4...10)
                    Toggle("重要", isOn: $vm.isImportant)
                }
                Section("対象") {
                    if !vm.gradYears.isEmpty {
                        MultiSelectField(
                            title: "学年",
                            items: vm.gradYears.map { MultiSelectOption(id: $0, title: "卒業 \($0) 年") },
                            label: \.title,
                            selection: $vm.selectedGradYears,
                            emptyMeansAll: true,
                            countLabel: { "\($0)学年" }
                        )
                    }
                    if !vm.groups.isEmpty {
                        MultiSelectField(
                            title: "グループ", items: vm.groups, label: \.name,
                            selection: $vm.selectedGroupIds, emptyMeansAll: true,
                            countLabel: { "\($0)グループ" }
                        )
                    }
                }
                Section("公開") {
                    Toggle("予約投稿", isOn: $vm.isScheduled)
                    if vm.isScheduled { DatePicker("公開日時", selection: $vm.scheduledAt) }
                }
            }
            .navigationTitle(vm.isEditing ? "お知らせ編集" : "お知らせ作成")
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
                "「\(vm.team.name)」にこのお知らせを作成しますか？",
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
