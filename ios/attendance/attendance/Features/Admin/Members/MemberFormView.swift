import SwiftUI
import Combine
import Supabase

/// メンバー追加/編集の入力ロール（Web の team_admins.role / member.role と一致）。
enum MemberRole: String, CaseIterable, Identifiable {
    case general, coach, manager, admin
    var id: String { rawValue }
    var label: String {
        switch self {
        case .general: "一般（選手・保護者）"
        case .coach: "コーチ"
        case .manager: "マネージャー"
        case .admin: "管理者"
        }
    }
}

@MainActor
final class MemberFormViewModel: ObservableObject {
    let team: ManageableTeam
    let editing: Member?
    let groups: [GroupFull]

    @Published var name = ""
    @Published var role: MemberRole = .general
    @Published var email = ""
    @Published var hasBirthday = false
    @Published var birthday = Date()
    @Published var selectedGroupIds: Set<UUID> = []
    @Published var expiresIn = "forever"   // 招待有効期限（追加時のみ）

    @Published var isSaving = false
    @Published var errorMessage: String?

    var isEditing: Bool { editing != nil }
    var canSave: Bool { !name.trimmingCharacters(in: .whitespaces).isEmpty }

    private static let dobFormatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    init(team: ManageableTeam, editing: Member?, groups: [GroupFull]) {
        self.team = team
        self.editing = editing
        self.groups = groups
        if let m = editing {
            name = m.name
            role = MemberRole(rawValue: m.role ?? "general") ?? .general
            email = m.email ?? ""
            if let b = m.birthday, let d = Self.dobFormatter.date(from: b) {
                hasBirthday = true
                birthday = d
            }
        }
    }

    /// 編集時は現在のグループ所属を初期選択。
    func preselectGroups(_ ids: Set<UUID>) { selectedGroupIds = ids }

    func save() async -> Bool {
        isSaving = true
        defer { isSaving = false }
        let trimmedEmail = email.trimmingCharacters(in: .whitespaces)
        if !trimmedEmail.isEmpty, !trimmedEmail.contains("@") {
            errorMessage = AppMessages.invalidEmail
            return false
        }
        let dob: String? = hasBirthday ? Self.dobFormatter.string(from: birthday) : nil
        let groupIds = Array(selectedGroupIds)

        do {
            if let m = editing {
                struct P: Encodable {
                    let p_member_id: UUID; let p_team_id: UUID; let p_name: String
                    let p_birthday: String?; let p_role: String; let p_email: String?
                    let p_group_ids: [UUID]
                }
                let _: AdminRPCResult = try await supabase.rpc("admin_update_member", params: P(
                    p_member_id: m.id, p_team_id: team.id,
                    p_name: name.trimmingCharacters(in: .whitespaces),
                    p_birthday: dob, p_role: role.rawValue,
                    p_email: trimmedEmail.isEmpty ? nil : trimmedEmail,
                    p_group_ids: groupIds
                )).execute().value
            } else {
                struct P: Encodable {
                    let p_team_id: UUID; let p_name: String; let p_birthday: String?
                    let p_role: String; let p_email: String?; let p_group_ids: [UUID]
                    let p_expires_in: String
                }
                let _: AdminRPCResult = try await supabase.rpc("admin_add_member", params: P(
                    p_team_id: team.id,
                    p_name: name.trimmingCharacters(in: .whitespaces),
                    p_birthday: dob, p_role: role.rawValue,
                    p_email: trimmedEmail.isEmpty ? nil : trimmedEmail,
                    p_group_ids: groupIds, p_expires_in: expiresIn
                )).execute().value
            }
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}

struct MemberFormView: View {
    @StateObject private var vm: MemberFormViewModel
    @Environment(\.dismiss) private var dismiss
    var currentGroupIds: Set<UUID> = []
    var onSaved: () -> Void

    init(team: ManageableTeam, editing: Member? = nil, groups: [GroupFull],
         currentGroupIds: Set<UUID> = [], onSaved: @escaping () -> Void) {
        _vm = StateObject(wrappedValue: MemberFormViewModel(team: team, editing: editing, groups: groups))
        self.currentGroupIds = currentGroupIds
        self.onSaved = onSaved
    }

    private let expiryOptions: [(String, String)] = [
        ("forever", "無期限"), ("7", "7日"), ("30", "30日"), ("90", "90日")
    ]

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack {
                        Text("対象組織"); Spacer()
                        TeamContextChip(id: vm.team.id, name: vm.team.name)
                    }
                }

                Section("基本情報") {
                    TextField("名前", text: $vm.name)
                    Picker("役割", selection: $vm.role) {
                        ForEach(MemberRole.allCases) { Text($0.label).tag($0) }
                    }
                    TextField("メール（任意・連携通知用）", text: $vm.email)
                        .keyboardType(.emailAddress).textInputAutocapitalization(.never)
                    Toggle("生年月日を設定", isOn: $vm.hasBirthday)
                    if vm.hasBirthday {
                        DatePicker("生年月日", selection: $vm.birthday, displayedComponents: .date)
                    }
                }

                if !vm.groups.isEmpty {
                    Section("グループ（自動グループは保存時に再計算されます）") {
                        ForEach(vm.groups) { group in
                            Toggle(group.name, isOn: Binding(
                                get: { vm.selectedGroupIds.contains(group.id) },
                                set: { on in
                                    if on { vm.selectedGroupIds.insert(group.id) }
                                    else { vm.selectedGroupIds.remove(group.id) }
                                }
                            ))
                        }
                    }
                }

                if !vm.isEditing {
                    Section("招待コードの有効期限") {
                        Picker("有効期限", selection: $vm.expiresIn) {
                            ForEach(expiryOptions, id: \.0) { Text($0.1).tag($0.0) }
                        }
                    }
                }
            }
            .navigationTitle(vm.isEditing ? "メンバー編集" : "メンバー追加")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("キャンセル") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(vm.isEditing ? "保存" : "追加") { Task { await commit() } }
                        .disabled(!vm.canSave || vm.isSaving)
                }
            }
            .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
                Button("OK") { vm.errorMessage = nil }
            } message: { Text(vm.errorMessage ?? "") }
            .onAppear { if vm.isEditing { vm.preselectGroups(currentGroupIds) } }
        }
    }

    private func commit() async {
        if await vm.save() { onSaved(); dismiss() }
    }
}
