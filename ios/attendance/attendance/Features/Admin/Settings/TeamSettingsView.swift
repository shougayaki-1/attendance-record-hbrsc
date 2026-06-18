import SwiftUI
import Combine
import Supabase

// MARK: - 補助モデル

/// 設定画面で編集するチーム情報（teams テーブルの該当カラム）。
private struct TeamSettingsRow: Decodable {
    let name: String
    let abbreviation: String?
    let eventTypeConfig: [String]?
    let fiscalYearStartMonth: Int?
    let fiscalYearStartDay: Int?
    let fileRetentionDays: Int?
    let deadlineMessage: String?
    let ownerId: UUID?

    enum CodingKeys: String, CodingKey {
        case name, abbreviation
        case eventTypeConfig = "event_type_config"
        case fiscalYearStartMonth = "fiscal_year_start_month"
        case fiscalYearStartDay = "fiscal_year_start_day"
        case fileRetentionDays = "file_retention_days"
        case deadlineMessage = "deadline_message"
        case ownerId = "owner_id"
    }
}

/// オーナー譲渡先の候補。
private struct StaffCandidate: Identifiable {
    let userId: UUID
    let role: String
    let name: String

    var id: UUID { userId }
}

private struct TeamUserRole: Decodable, Identifiable {
    let userId: UUID
    let name: String?
    let email: String?
    let role: String
    var id: UUID { userId }
}

/// 卒業/進級アーカイブ候補。
private struct ArchivableMember: Decodable, Identifiable {
    let id: UUID
    let name: String
    let graduationYear: Int?

    enum CodingKeys: String, CodingKey {
        case id, name
        case graduationYear = "graduation_year"
    }
}

@MainActor
fileprivate final class TeamSettingsViewModel: ObservableObject {
    let team: ManageableTeam

    @Published var name = ""
    @Published var abbreviation = ""
    @Published var eventTypes: [String] = []
    @Published var fiscalMonth = 4
    @Published var fiscalDay = 1
    @Published var fileRetentionDays = 30
    @Published var deadlineMessage = ""

    @Published var isOwner = false
    @Published var staff: [StaffCandidate] = []
    @Published var selectedNewOwnerId: UUID?
    @Published var teamUsers: [TeamUserRole] = []

    @Published var isLoading = false
    @Published var isSaving = false
    @Published var errorMessage: String?
    @Published var usersErrorMessage: String?
    @Published var toast: String?

    var isSchool: Bool { team.category == "school" }
    private var teamPath: String { "/api/teams/\(team.id.uuidString.lowercased())" }

    init(team: ManageableTeam) { self.team = team }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let row: TeamSettingsRow = try await supabase
                .from("teams")
                .select("name,abbreviation,event_type_config,fiscal_year_start_month,fiscal_year_start_day,file_retention_days,deadline_message,owner_id")
                .eq("id", value: team.id)
                .single()
                .execute().value
            name = row.name
            abbreviation = row.abbreviation ?? ""
            eventTypes = row.eventTypeConfig ?? []
            fiscalMonth = row.fiscalYearStartMonth ?? 4
            fiscalDay = row.fiscalYearStartDay ?? 1
            fileRetentionDays = row.fileRetentionDays ?? 30
            deadlineMessage = row.deadlineMessage ?? ""

            if let uid = try? await supabase.auth.session.user.id {
                isOwner = (row.ownerId == uid)
            }
        } catch {
            errorMessage = error.localizedDescription
        }
        if team.canManageMembers { await loadUsers() }
    }

    func loadUsers() async {
        usersErrorMessage = nil
        do {
            struct Response: Decodable { let users: [TeamUserRole] }
            let response: Response = try await APIClient.send("\(teamPath)/users", method: "GET", body: Optional<EmptyAPIRequest>.none)
            teamUsers = response.users
            if isOwner {
                staff = response.users.filter { $0.role != "owner" }.map {
                    StaffCandidate(userId: $0.userId, role: $0.role, name: $0.name ?? $0.email ?? "(名前未設定)")
                }
            }
        } catch {
            usersErrorMessage = error.localizedDescription
        }
    }

    var normalizedEventTypes: [String] {
        eventTypes.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
    }

    var eventTypesAreValid: Bool {
        !normalizedEventTypes.isEmpty && Set(normalizedEventTypes).count == normalizedEventTypes.count
    }

    var canSave: Bool {
        !name.trimmingCharacters(in: .whitespaces).isEmpty
            && abbreviation.count <= 10 && eventTypesAreValid && !isSaving
    }

    func save() async -> Bool {
        isSaving = true
        defer { isSaving = false }
        struct Payload: Encodable {
            let name: String
            let abbreviation: String?
            let eventTypeConfig: [String]
            let fiscalMonth: Int
            let fiscalDay: Int
            let fileRetentionDays: Int
            let deadlineMessage: String?
        }
        let types = normalizedEventTypes
        let payload = Payload(
            name: name.trimmingCharacters(in: .whitespacesAndNewlines),
            abbreviation: trimmedOrNil(abbreviation),
            eventTypeConfig: types,
            fiscalMonth: fiscalMonth,
            fiscalDay: fiscalDay,
            fileRetentionDays: fileRetentionDays,
            deadlineMessage: trimmedOrNil(deadlineMessage)
        )
        do {
            let _: MutationAPIResponse = try await APIClient.send(teamPath, method: "PATCH", body: payload)
            toast = "設定を保存しました"
            NotificationCenter.default.post(name: .teamsDidChange, object: nil)
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func transfer() async -> Bool {
        guard let newOwnerId = selectedNewOwnerId else { return false }
        struct Payload: Encodable { let newOwnerId: UUID }
        do {
            let _: MutationAPIResponse = try await APIClient.send(
                "\(teamPath)/transfer", method: "POST", body: Payload(newOwnerId: newOwnerId)
            )
            toast = "オーナー権限を譲渡しました"
            NotificationCenter.default.post(name: .teamsDidChange, object: nil)
            await load()
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func deleteTeam() async -> Bool {
        do {
            let _: MutationAPIResponse = try await APIClient.send(
                teamPath, method: "DELETE", body: Optional<EmptyAPIRequest>.none
            )
            NotificationCenter.default.post(name: .teamsDidChange, object: nil)
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func updateRole(userId: UUID, role: String) async {
        struct Payload: Encodable { let userId: UUID; let role: String }
        do {
            let _: MutationAPIResponse = try await APIClient.send("\(teamPath)/users", method: "PATCH", body: Payload(userId: userId, role: role))
            toast = "権限を更新しました"
            await load()
        } catch { errorMessage = error.localizedDescription }
    }

    private func trimmedOrNil(_ s: String) -> String? {
        let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}

struct TeamSettingsView: View {
    @StateObject private var vm: TeamSettingsViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var confirm: ConfirmAction?
    @State private var showingArchive = false
    @State private var showingFiscalDate = false

    private let months = Array(1...12)
    private let days = Array(1...31)

    init(team: ManageableTeam) {
        _vm = StateObject(wrappedValue: TeamSettingsViewModel(team: team))
    }

    var body: some View {
        Form {
            Section {
                TextField("正式名称", text: $vm.name)
                TextField("短縮名称", text: $vm.abbreviation)
                    .onChange(of: vm.abbreviation) { _, value in
                        if value.count > 10 { vm.abbreviation = String(value.prefix(10)) }
                    }
            } header: {
                Text("基本情報")
            } footer: {
                Text("正式名称はチームの表示名です。短縮名称はメール件名や狭い表示領域で使用します（10文字以内）。")
            }

            Section {
                ForEach(Array(vm.eventTypes.indices), id: \.self) { index in
                    TextField("種別名", text: $vm.eventTypes[index])
                }
                .onDelete { vm.eventTypes.remove(atOffsets: $0) }
                .onMove { vm.eventTypes.move(fromOffsets: $0, toOffset: $1) }
                Button {
                    vm.eventTypes.append("")
                } label: {
                    Label("種別を追加", systemImage: "plus")
                }
            } header: {
                Text("イベント種別")
            } footer: {
                if !vm.eventTypesAreValid {
                    Text("1件以上必要です。空欄と重複は保存できません。").foregroundStyle(.red)
                } else {
                    Text("イベント作成時の選択肢です。編集モードで並べ替えられます。")
                }
            }

            if vm.isSchool {
                Section {
                    Button { showingFiscalDate = true } label: {
                        LabeledContent("基準日", value: "\(vm.fiscalMonth)月\(vm.fiscalDay)日")
                    }
                    .foregroundStyle(.primary)
                } header: {
                    Text("年度更新の基準日")
                } footer: {
                    Text("この日付を境に学年が一つ上がります。")
                }
            }

            if vm.team.canManageMembers {
                Section {
                    if let message = vm.usersErrorMessage {
                        ContentUnavailableView {
                            Label("利用者を取得できません", systemImage: "exclamationmark.triangle")
                        } description: { Text(message) } actions: {
                            Button("再試行") { Task { await vm.loadUsers() } }
                        }
                    }
                    ForEach(vm.teamUsers) { user in
                        HStack {
                            VStack(alignment: .leading) { Text(user.name ?? user.email ?? "ユーザー"); Text(user.email ?? "").font(.caption).foregroundStyle(.secondary) }
                            Spacer()
                            if user.role == "owner" { Text("Owner").foregroundStyle(.secondary) }
                            else {
                                Menu(user.role.capitalized) {
                                    ForEach(["admin", "manager", "coach", "general"], id: \.self) { role in
                                        Button(role.capitalized) { Task { await vm.updateRole(userId: user.userId, role: role) } }
                                    }
                                }
                            }
                        }
                    }
                } header: {
                    Text("利用者と権限")
                } footer: {
                    Text("Owner はチーム全体を管理します。その他の利用者は役割に応じた操作のみ行えます。")
                }
            }

            Section {
                Stepper("ファイル保存期間: \(vm.fileRetentionDays)日", value: $vm.fileRetentionDays, in: 1...365)
            } header: {
                Text("ファイル管理")
            } footer: {
                Text("添付ファイルを保持する期間です。")
            }

            Section {
                TextField("期限切れメッセージ", text: $vm.deadlineMessage, axis: .vertical)
                    .lineLimit(1...3)
            } header: {
                Text("回答設定")
            } footer: {
                Text("回答期限を過ぎたイベントに表示されるメッセージです。")
            }

            if vm.isSchool {
                Section {
                    Button {
                        showingArchive = true
                    } label: {
                        Label("年度の切り替え（卒業者の整理）", systemImage: "graduationcap")
                    }
                } footer: {
                    Text("年度を過ぎた在籍メンバーをまとめてアーカイブします。学年は基準日に自動で上がります。")
                }
            }

            // Danger Zone（オーナーのみ）
            if vm.isOwner {
                Section("オーナー権限の譲渡") {
                    if vm.staff.isEmpty {
                        Text("譲渡できるスタッフがいません").foregroundStyle(.secondary).font(.caption)
                    } else {
                        Picker("譲渡先", selection: $vm.selectedNewOwnerId) {
                            Text("選択してください").tag(UUID?.none)
                            ForEach(vm.staff) { s in
                                Text(s.name).tag(UUID?.some(s.userId))
                            }
                        }
                        Button("譲渡を実行") {
                            confirm = ConfirmAction(
                                title: "オーナー権限を譲渡しますか？",
                                message: "あなたは管理者(admin)に変更されます。",
                                buttonTitle: "譲渡する", role: nil,
                                action: { Task { await vm.transfer() } }
                            )
                        }
                        .disabled(vm.selectedNewOwnerId == nil)
                    }
                }

                Section {
                    Button("このチームを削除", role: .destructive) {
                        confirm = ConfirmAction(
                            title: "本当にチームを削除しますか？",
                            message: "すべてのデータが完全に削除され、復元できません。",
                            buttonTitle: "完全に削除する",
                            action: {
                                Task { if await vm.deleteTeam() { dismiss() } }
                            }
                        )
                    }
                } header: {
                    Text("Danger Zone")
                } footer: {
                    Text("チームのオーナーのみが削除できます。")
                }
            }
        }
        .navigationTitle("チーム設定")
        .navigationBarTitleDisplayMode(.inline)
        .overlay { if vm.isLoading { ProgressView() } }
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button("保存") { Task { await vm.save() } }
                    .disabled(!vm.canSave)
            }
        }
        .sheet(isPresented: $showingArchive) {
            ArchiveGraduatedView(team: vm.team)
        }
        .sheet(isPresented: $showingFiscalDate) {
            FiscalDatePicker(month: $vm.fiscalMonth, day: $vm.fiscalDay)
        }
        .confirmDialog($confirm)
        .overlay(alignment: .bottom) { ToastView(message: $vm.toast) }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
        .task { await vm.load() }
    }
}

private struct FiscalDatePicker: View {
    @Binding var month: Int
    @Binding var day: Int
    @Environment(\.dismiss) private var dismiss

    private var validDays: [Int] {
        let date = Calendar(identifier: .gregorian).date(from: DateComponents(year: 2001, month: month, day: 1))!
        return Array(Calendar(identifier: .gregorian).range(of: .day, in: .month, for: date)!)
    }

    var body: some View {
        NavigationStack {
            HStack(spacing: 0) {
                Picker("月", selection: $month) {
                    ForEach(1...12, id: \.self) { Text("\($0)月").tag($0) }
                }
                Picker("日", selection: $day) {
                    ForEach(validDays, id: \.self) { Text("\($0)日").tag($0) }
                }
            }
            .pickerStyle(.wheel)
            .onChange(of: month) { _, _ in
                day = min(day, validDays.last ?? 28)
            }
            .navigationTitle("年度更新の基準日")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("完了") { dismiss() } }
            }
        }
        .presentationDetents([.medium])
    }
}

// MARK: - 卒業/進級アーカイブ

@MainActor
private final class ArchiveGraduatedViewModel: ObservableObject {
    let team: ManageableTeam
    @Published var members: [ArchivableMember] = []
    @Published var selected: Set<UUID> = []
    @Published var isLoading = false
    @Published var isWorking = false
    @Published var errorMessage: String?
    @Published var resultMessage: String?

    private var basePath: String { "/api/teams/\(team.id.uuidString.lowercased())/archive" }

    init(team: ManageableTeam) { self.team = team }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        struct Response: Decodable { let members: [ArchivableMember] }
        do {
            let res: Response = try await APIClient.send(basePath, method: "GET", body: Optional<EmptyAPIRequest>.none)
            members = res.members
            selected = Set(res.members.map(\.id))   // 既定で全選択
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func archive() async {
        guard !selected.isEmpty else { return }
        isWorking = true
        defer { isWorking = false }
        struct Payload: Encodable { let memberIds: [UUID] }
        struct Response: Decodable { let count: Int? }
        do {
            let res: Response = try await APIClient.send(
                basePath, method: "POST", body: Payload(memberIds: Array(selected))
            )
            resultMessage = "\(res.count ?? selected.count)名をアーカイブしました"
            NotificationCenter.default.post(name: .teamsDidChange, object: nil)
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

private struct ArchiveGraduatedView: View {
    @StateObject private var vm: ArchiveGraduatedViewModel
    @Environment(\.dismiss) private var dismiss

    init(team: ManageableTeam) {
        _vm = StateObject(wrappedValue: ArchiveGraduatedViewModel(team: team))
    }

    var body: some View {
        NavigationStack {
            List {
                if vm.members.isEmpty, !vm.isLoading {
                    ContentUnavailableView(
                        "対象のメンバーはいません",
                        systemImage: "checkmark.seal",
                        description: Text("年度を過ぎた在籍メンバーはいません。")
                    )
                }
                ForEach(vm.members) { member in
                    Button {
                        if vm.selected.contains(member.id) { vm.selected.remove(member.id) }
                        else { vm.selected.insert(member.id) }
                    } label: {
                        HStack {
                            Image(systemName: vm.selected.contains(member.id) ? "checkmark.circle.fill" : "circle")
                                .foregroundStyle(vm.selected.contains(member.id) ? .blue : .secondary)
                            Text(member.name).foregroundStyle(.primary)
                            Spacer()
                            if let y = member.graduationYear {
                                Text("\(y)卒").font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
            .navigationTitle("年度の切り替え")
            .navigationBarTitleDisplayMode(.inline)
            .overlay { if vm.isLoading { ProgressView() } }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("閉じる") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("アーカイブ") { Task { await vm.archive() } }
                        .disabled(vm.selected.isEmpty || vm.isWorking)
                }
            }
            .task { await vm.load() }
            .alert("完了", isPresented: .constant(vm.resultMessage != nil)) {
                Button("OK") { vm.resultMessage = nil }
            } message: { Text(vm.resultMessage ?? "") }
            .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
                Button("OK") { vm.errorMessage = nil }
            } message: { Text(vm.errorMessage ?? "") }
        }
    }
}
