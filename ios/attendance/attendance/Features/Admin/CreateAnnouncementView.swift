import SwiftUI
import Combine
import Supabase

@MainActor
final class CreateAnnouncementViewModel: ObservableObject {
    @Published var teamId: UUID
    @Published var title = ""
    @Published var content = ""
    @Published var isImportant = false
    @Published var isSaving = false
    @Published var errorMessage: String?

    let teams: [ManageableTeam]

    init(teams: [ManageableTeam]) {
        self.teams = teams
        self.teamId = teams.first?.id ?? UUID()
    }

    var canSave: Bool {
        !title.trimmingCharacters(in: .whitespaces).isEmpty
            && !content.trimmingCharacters(in: .whitespaces).isEmpty
            && !teams.isEmpty
    }

    /// announcements に insert（RLS manage_announcements がロールを検証）。
    func save() async -> Bool {
        isSaving = true
        defer { isSaving = false }
        struct Payload: Encodable {
            let team_id: UUID
            let title: String
            let content: String
            let importance: String
        }
        let payload = Payload(
            team_id: teamId,
            title: title.trimmingCharacters(in: .whitespacesAndNewlines),
            content: content.trimmingCharacters(in: .whitespacesAndNewlines),
            importance: isImportant ? "high" : "normal"
        )
        do {
            try await supabase.from("announcements").insert(payload).execute()
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}

struct CreateAnnouncementView: View {
    @StateObject private var vm: CreateAnnouncementViewModel
    @Environment(\.dismiss) private var dismiss
    var onCreated: () -> Void

    init(teams: [ManageableTeam], onCreated: @escaping () -> Void) {
        _vm = StateObject(wrappedValue: CreateAnnouncementViewModel(teams: teams))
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
                Section {
                    TextField("タイトル", text: $vm.title)
                    TextField("本文", text: $vm.content, axis: .vertical).lineLimit(4...10)
                    Toggle("重要", isOn: $vm.isImportant)
                }
            }
            .navigationTitle("お知らせ作成")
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
