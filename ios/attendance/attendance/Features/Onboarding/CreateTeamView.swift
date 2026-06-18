import SwiftUI
import Combine

@MainActor
final class CreateTeamViewModel: ObservableObject {
    enum Category: String, CaseIterable, Identifiable, Codable {
        case school, general
        var id: String { rawValue }
        var label: String { self == .school ? "学校・学年で管理" : "一般チーム" }
    }

    struct Request: Encodable { let name: String; let category: String }
    struct Response: Decodable { let success: Bool; let teamId: UUID }

    @Published var name = ""
    @Published var category: Category = .school
    @Published var isSaving = false
    @Published var errorMessage: String?

    var canSave: Bool { !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    func save() async -> Bool {
        isSaving = true
        defer { isSaving = false }
        do {
            let _: Response = try await APIClient.send(
                "/api/teams", method: "POST",
                body: Request(name: name.trimmingCharacters(in: .whitespacesAndNewlines), category: category.rawValue)
            )
            NotificationCenter.default.post(name: .teamsDidChange, object: nil)
            return true
        } catch { errorMessage = error.localizedDescription; return false }
    }
}

struct CreateTeamView: View {
    @StateObject private var vm = CreateTeamViewModel()
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                Section("組織の種類") {
                    Picker("種類", selection: $vm.category) {
                        ForEach(CreateTeamViewModel.Category.allCases) { Text($0.label).tag($0) }
                    }
                    .pickerStyle(.inline)
                }
                Section {
                    TextField("チーム名", text: $vm.name)
                        .textInputAutocapitalization(.never)
                } header: {
                    Text("組織情報")
                } footer: {
                    Text("作成時に「選手」「スタッフ」のグループが用意されます。")
                }
            }
            .navigationTitle("組織を作成")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("キャンセル") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("作成") { Task { if await vm.save() { dismiss() } } }
                        .disabled(!vm.canSave || vm.isSaving)
                }
            }
            .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
                Button("OK") { vm.errorMessage = nil }
            } message: { Text(vm.errorMessage ?? "") }
        }
    }
}
