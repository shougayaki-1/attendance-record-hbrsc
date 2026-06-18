import SwiftUI
import Combine
import Supabase

@MainActor
final class EventDetailViewModel: ObservableObject {
    @Published var summary: AttendanceSummary = .empty
    @Published var members: [Member] = []
    @Published var attendances: [UUID: Attendance] = [:] // member_id -> Attendance
    @Published var notes: [UUID: String] = [:]            // member_id -> 編集中メモ
    @Published var manageTeam: ManageableTeam?            // 管理可能なら対象組織が入る
    @Published var readStats: ReadStats = .empty
    @Published var isSendingReminder = false
    @Published var reminderResult: String?
    @Published var isLoading = false
    @Published var errorMessage: String?

    let event: Event
    init(event: Event) { self.event = event }

    func loadPermission() async {
        let teams = (try? await AdminAccess.loadManageableTeams()) ?? []
        manageTeam = teams.first { $0.id == event.teamId }
        // 管理者向けに既読統計を取得
        if manageTeam != nil {
            if let stats: [ReadStats] = try? await supabase
                .rpc("get_event_read_stats", params: ["p_event_id": event.id])
                .execute().value {
                readStats = stats.first ?? .empty
            }
        }
    }

    /// 未回答メンバーへ出欠リマインダーを送信（REST 経由で既存 push 基盤を再利用）。
    func sendReminder() async {
        isSendingReminder = true
        defer { isSendingReminder = false }
        do {
            guard let token = try? await supabase.auth.session.accessToken else {
                reminderResult = "認証エラー"; return
            }
            guard let url = URL(string: "\(SupabaseConfig.baseURL)/api/events/\(event.id.uuidString.lowercased())/remind") else { return }
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            let (data, response) = try await URLSession.shared.data(for: req)
            let code = (response as? HTTPURLResponse)?.statusCode ?? 0
            if code == 200 {
                reminderResult = "リマインダーを送信しました"
            } else {
                struct ErrBody: Decodable { let error: String? }
                let msg = (try? JSONDecoder().decode(ErrBody.self, from: data))?.error
                reminderResult = msg ?? "送信に失敗しました (\(code))"
            }
        } catch {
            reminderResult = error.localizedDescription
        }
    }

    func deleteEvent() async -> Bool {
        do {
            let _: MutationAPIResponse = try await APIClient.send(
                "/api/events/\(event.id.uuidString.lowercased())",
                method: "DELETE",
                body: Optional<EmptyAPIRequest>.none
            )
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            async let membersTask: [Member] = supabase
                .from("members")
                .select("id,team_id,family_id,name,graduation_year,status")
                .eq("team_id", value: event.teamId)
                .eq("status", value: "active")
                .order("name", ascending: true)
                .execute().value

            async let attendancesTask: [Attendance] = supabase
                .from("attendances")
                .select("id,event_id,member_id,status,note,is_verified,updated_at")
                .eq("event_id", value: event.id)
                .execute().value

            async let summaryTask: [AttendanceSummary] = supabase
                .rpc("get_attendance_summary", params: ["p_event_id": event.id])
                .execute().value

            let (members, attendances, summary) = try await (membersTask, attendancesTask, summaryTask)
            self.members = members
            self.attendances = Dictionary(uniqueKeysWithValues: attendances.map { ($0.memberId, $0) })
            self.notes = Dictionary(uniqueKeysWithValues: attendances.map { ($0.memberId, $0.note ?? "") })
            self.summary = summary.first ?? .empty
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    // 検索・絞り込み
    @Published var searchText = ""
    @Published var statusFilter: AttendanceStatus?   // nil = すべて

    var filteredMembers: [Member] {
        members.filter { m in
            (searchText.isEmpty || m.name.localizedCaseInsensitiveContains(searchText))
                && (statusFilter == nil || status(for: m.id) == statusFilter)
        }
    }

    func status(for memberId: UUID) -> AttendanceStatus {
        attendances[memberId]?.status ?? .undecided
    }

    func isVerified(_ memberId: UUID) -> Bool {
        attendances[memberId]?.isVerified ?? false
    }

    /// 出欠・メモ・検証フラグを upsert（unique 制約 event_id,member_id を利用）。
    /// status を省略すると現在の回答を維持する。verified を省略すると現状維持。
    func save(memberId: UUID, status: AttendanceStatus? = nil, verified: Bool? = nil) async {
        let newStatus = status ?? self.status(for: memberId)
        let note = notes[memberId]?.trimmingCharacters(in: .whitespacesAndNewlines)
        struct Payload: Encodable {
            let event_id: UUID
            let member_id: UUID
            let status: String
            let note: String?
            let is_verified: Bool
            let updated_at: String
        }
        let payload = Payload(
            event_id: event.id,
            member_id: memberId,
            status: newStatus.rawValue,
            note: (note?.isEmpty == true) ? nil : note,
            is_verified: verified ?? isVerified(memberId),
            updated_at: ISO8601DateFormatter().string(from: .now)
        )
        do {
            try await supabase
                .from("attendances")
                .upsert(payload, onConflict: "event_id,member_id")
                .execute()
            await load() // 集計を引き直す
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

struct EventDetailView: View {
    let event: Event
    @StateObject private var vm: EventDetailViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var calendarMessage: String?
    @State private var editing = false
    @State private var confirmingDelete = false

    init(event: Event) {
        self.event = event
        _vm = StateObject(wrappedValue: EventDetailViewModel(event: event))
    }

    var body: some View {
        List {
            Section {
                if let loc = event.location {
                    Label(loc, systemImage: "mappin.and.ellipse")
                }
                Label(event.startAt.formatted(.dateTime.month().day().weekday().hour().minute()),
                      systemImage: "clock")
                if let desc = event.description, !desc.isEmpty {
                    MarkdownText(text: desc, font: .callout, color: .secondary)
                }
                Button {
                    Task {
                        do {
                            try await CalendarService.add(event)
                            calendarMessage = "カレンダーに追加しました"
                        } catch {
                            calendarMessage = error.localizedDescription
                        }
                    }
                } label: {
                    Label("カレンダーに追加", systemImage: "calendar.badge.plus")
                }
            }

            if let attachments = event.attachments, !attachments.isEmpty {
                Section("添付ファイル") {
                    ForEach(attachments) { file in
                        if let link = file.webViewLink, let url = URL(string: link) {
                            Link(destination: url) {
                                Label(file.name, systemImage: "doc")
                            }
                        } else {
                            Label(file.name, systemImage: "doc")
                                .foregroundStyle(.secondary)
                        }
                    }
                }
            }

            Section("出席状況") {
                VStack(alignment: .leading, spacing: 6) {
                    ProgressView(value: vm.summary.attendanceRate) {
                        HStack {
                            Text("出席 \(vm.summary.present)名")
                            Spacer()
                            Text("回答 \(vm.summary.responded)/\(vm.summary.total)")
                                .foregroundStyle(.secondary)
                        }
                        .font(.subheadline.monospacedDigit())
                    }
                    .tint(.green)
                }
                .padding()
                .glassEffect(in: .rect(cornerRadius: 16))
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets(top: 4, leading: 16, bottom: 4, trailing: 16))
            }

            // 管理者向け: 既読統計 + リマインダー送信
            if vm.manageTeam != nil {
                Section("既読状況") {
                    LabeledContent("既読", value: "\(vm.readStats.read) / \(vm.readStats.total)")
                    Button {
                        Task { await vm.sendReminder() }
                    } label: {
                        if vm.isSendingReminder {
                            ProgressView()
                        } else {
                            Label("未回答者にリマインダーを送信", systemImage: "bell.badge")
                        }
                    }
                    .disabled(vm.isSendingReminder)
                }
            }

            Section {
                HStack {
                    Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                    TextField("名前で検索", text: $vm.searchText)
                    Menu {
                        Button("すべて") { vm.statusFilter = nil }
                        ForEach(AttendanceStatus.allCases) { s in
                            Button(s.label) { vm.statusFilter = s }
                        }
                    } label: {
                        Label(vm.statusFilter?.label ?? "絞り込み", systemImage: "line.3.horizontal.decrease.circle")
                            .labelStyle(.iconOnly)
                    }
                }
            }

            Section("回答（\(vm.filteredMembers.count)名）") {
                ForEach(vm.filteredMembers) { member in
                    VStack(alignment: .leading, spacing: 6) {
                        HStack {
                            Text(member.name).font(.subheadline.bold())
                            if vm.isVerified(member.id) {
                                Image(systemName: "checkmark.seal.fill").foregroundStyle(.green).font(.caption)
                            }
                        }
                        Picker("", selection: Binding(
                            get: { vm.status(for: member.id) },
                            set: { newValue in Task { await vm.save(memberId: member.id, status: newValue) } }
                        )) {
                            ForEach(AttendanceStatus.allCases) { status in
                                Text(status.label).tag(status)
                            }
                        }
                        .pickerStyle(.segmented)

                        TextField("メモ（任意）", text: Binding(
                            get: { vm.notes[member.id] ?? "" },
                            set: { vm.notes[member.id] = $0 }
                        ))
                        .textFieldStyle(.roundedBorder)
                        .font(.caption)
                        .submitLabel(.done)
                        .onSubmit { Task { await vm.save(memberId: member.id) } }

                        // 管理者のみ：出席の検証フラグ
                        if vm.manageTeam != nil {
                            Toggle("検証済み", isOn: Binding(
                                get: { vm.isVerified(member.id) },
                                set: { on in Task { await vm.save(memberId: member.id, verified: on) } }
                            ))
                            .font(.caption)
                        }
                    }
                    .padding(.vertical, 2)
                }
            }
        }
        .navigationTitle(event.title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if let team = vm.manageTeam {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Button { editing = true } label: { Label("編集", systemImage: "pencil") }
                        Button(role: .destructive) { confirmingDelete = true } label: {
                            Label("削除", systemImage: "trash")
                        }
                    } label: {
                        Image(systemName: "ellipsis.circle")
                    }
                    .accessibilityLabel("管理（\(team.name)）")
                }
            }
        }
        .sheet(isPresented: $editing) {
            if let team = vm.manageTeam {
                EventFormView(team: team, editingEvent: event) {
                    Task { await vm.load() }
                }
            }
        }
        .confirmationDialog(
            "「\(vm.manageTeam?.name ?? "")」のこのイベントを削除しますか？",
            isPresented: $confirmingDelete, titleVisibility: .visible
        ) {
            Button("削除する", role: .destructive) {
                Task { if await vm.deleteEvent() { dismiss() } }
            }
            Button("キャンセル", role: .cancel) {}
        }
        .overlay { if vm.isLoading && vm.members.isEmpty { ProgressView() } }
        .task { await vm.load(); await vm.loadPermission() }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
        .alert("カレンダー", isPresented: .constant(calendarMessage != nil)) {
            Button("OK") { calendarMessage = nil }
        } message: { Text(calendarMessage ?? "") }
        .alert("リマインダー", isPresented: .constant(vm.reminderResult != nil)) {
            Button("OK") { vm.reminderResult = nil }
        } message: { Text(vm.reminderResult ?? "") }
    }
}
