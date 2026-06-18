import SwiftUI
import Combine
import Supabase

@MainActor
final class CreateEventViewModel: ObservableObject {
    @Published var teamId: UUID
    @Published var title = ""
    @Published var eventType = "練習"
    @Published var startAt = Date()
    @Published var hasEnd = false
    @Published var endAt = Date().addingTimeInterval(60 * 60)
    @Published var location = ""
    @Published var detail = ""
    @Published var isSaving = false
    @Published var errorMessage: String?

    let eventTypes = ["練習", "試合", "イベント", "その他"]
    let teams: [ManageableTeam]

    init(teams: [ManageableTeam]) {
        self.teams = teams
        self.teamId = teams.first?.id ?? UUID()
    }

    var canSave: Bool {
        !title.trimmingCharacters(in: .whitespaces).isEmpty && !teams.isEmpty
    }

    /// events に insert（RLS manage_events がロールを検証）。
    func save() async -> Bool {
        isSaving = true
        defer { isSaving = false }
        struct Payload: Encodable {
            let team_id: UUID
            let title: String
            let event_type: String
            let start_at: String
            let end_at: String?
            let location: String?
            let description: String?
        }
        let iso = ISO8601DateFormatter()
        let trimmedLocation = location.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedDetail = detail.trimmingCharacters(in: .whitespacesAndNewlines)
        let payload = Payload(
            team_id: teamId,
            title: title.trimmingCharacters(in: .whitespacesAndNewlines),
            event_type: eventType,
            start_at: iso.string(from: startAt),
            end_at: hasEnd ? iso.string(from: endAt) : nil,
            location: trimmedLocation.isEmpty ? nil : trimmedLocation,
            description: trimmedDetail.isEmpty ? nil : trimmedDetail
        )
        do {
            try await supabase.from("events").insert(payload).execute()
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}

struct CreateEventView: View {
    @StateObject private var vm: CreateEventViewModel
    @Environment(\.dismiss) private var dismiss
    var onCreated: () -> Void

    init(teams: [ManageableTeam], onCreated: @escaping () -> Void) {
        _vm = StateObject(wrappedValue: CreateEventViewModel(teams: teams))
        self.onCreated = onCreated
    }

    var body: some View {
        NavigationStack {
            Form {
                if vm.teams.count > 1 {
                    Picker("チーム", selection: $vm.teamId) {
                        ForEach(vm.teams) { Text($0.name).tag($0.id) }
                    }
                }
                Section("基本情報") {
                    TextField("タイトル", text: $vm.title)
                    Picker("種別", selection: $vm.eventType) {
                        ForEach(vm.eventTypes, id: \.self) { Text($0).tag($0) }
                    }
                    DatePicker("開始", selection: $vm.startAt)
                    Toggle("終了時刻を設定", isOn: $vm.hasEnd)
                    if vm.hasEnd {
                        DatePicker("終了", selection: $vm.endAt)
                    }
                }
                Section("詳細") {
                    TextField("場所", text: $vm.location)
                    TextField("説明", text: $vm.detail, axis: .vertical).lineLimit(3...6)
                }
            }
            .navigationTitle("イベント作成")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("キャンセル") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("作成") {
                        Task {
                            if await vm.save() {
                                onCreated()
                                dismiss()
                            }
                        }
                    }
                    .disabled(!vm.canSave || vm.isSaving)
                }
            }
            .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
                Button("OK") { vm.errorMessage = nil }
            } message: { Text(vm.errorMessage ?? "") }
        }
    }
}
