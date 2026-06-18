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
    @Published var canVerify = false                       // coach以上は出欠確認が可能
    @Published var responseMembers: [LinkedFamilyMember] = []
    @Published var readStats: ReadStats = .empty
    @Published var isSendingReminder = false
    @Published var savingMemberIds: Set<UUID> = []
    @Published var reminderResult: String?
    @Published var toast: String?
    @Published var isLoading = false
    @Published var errorMessage: String?

    func exportCSV() async -> URL? {
        func csv(_ value: String) -> String { "\"\(value.replacingOccurrences(of: "\"", with: "\"\""))\"" }
        var lines = ["name,status,note,verified"]
        for member in filteredMembers {
            let attendance = attendances[member.id]
            lines.append([member.name, status(for: member.id).rawValue, attendance?.note ?? "", isVerified(member.id) ? "true" : "false"]
                .map(csv).joined(separator: ","))
        }
        let safeTitle = event.title.replacingOccurrences(of: "/", with: "-")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("\(safeTitle)-attendance.csv")
        do {
            try ("\u{feff}" + lines.joined(separator: "\r\n")).data(using: .utf8)?.write(to: url, options: .atomic)
            return url
        } catch { errorMessage = error.localizedDescription; return nil }
    }

    let event: Event
    init(event: Event) { self.event = event }

    func loadPermission() async {
        let teams = (try? await AdminAccess.loadManageableTeams()) ?? []
        manageTeam = teams.first { $0.id == event.teamId }
        let role: String? = try? await supabase
            .rpc("get_user_role_in_team", params: ["_team_id": event.teamId])
            .execute().value
        canVerify = ["owner", "admin", "manager", "coach"].contains(role ?? "")
        // コーチ以上向けに既読統計を取得
        if canVerify {
            if let stats: [ReadStats] = try? await supabase
                .rpc("get_event_read_stats", params: ["p_event_id": event.id])
                .execute().value {
                readStats = stats.first ?? .empty
            }
        }
    }

    func loadFamilyContext() async {
        responseMembers = ((try? await FamilyAttendanceLoader.members()) ?? []).filter {
            $0.teamId == event.teamId && FamilyAttendanceLoader.isTarget($0, for: event)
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

    /// Web と共通の期限・対象・権限検証を通して出欠を更新する。
    /// status を省略すると現在の回答を維持する。verified を省略すると現状維持。
    func save(memberId: UUID, status: AttendanceStatus? = nil, verified: Bool? = nil) async {
        guard !savingMemberIds.contains(memberId) else { return }
        savingMemberIds.insert(memberId)
        defer { savingMemberIds.remove(memberId) }
        let newStatus = status ?? self.status(for: memberId)
        let note = notes[memberId]?.trimmingCharacters(in: .whitespacesAndNewlines)
        struct Payload: Encodable {
            let memberId: UUID
            let status: String
            let note: String?
            let isVerified: Bool?
        }
        let payload = Payload(
            memberId: memberId,
            status: newStatus.rawValue,
            note: (note?.isEmpty == true) ? nil : note,
            isVerified: canVerify ? (verified ?? isVerified(memberId)) : nil
        )
        do {
            struct Response: Decodable { let success: Bool }
            let _: Response = try await APIClient.send(
                "/api/events/\(event.id.uuidString.lowercased())/attendance",
                method: "PUT", body: payload
            )
            await load() // 集計を引き直す
            if verified != nil { toast = "出席確認を更新しました" }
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
    @State private var exportedCSV: EventCSVFile?
    @State private var answering = false
    @State private var noteMember: Member?
    @State private var showingReadStatus = false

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
                if event.locationLatitude != nil {
                    LocationPreview(value: LocationValue(
                        name: event.location ?? "会場", address: event.locationAddress ?? "",
                        latitude: event.locationLatitude, longitude: event.locationLongitude,
                        externalURL: event.locationUrl ?? ""
                    ))
                } else if let rawURL = event.locationUrl, let url = URL(string: rawURL) {
                    Link("地図を開く", destination: url)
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

            if !vm.responseMembers.isEmpty {
                Section("あなたの出欠回答") {
                    ForEach(vm.responseMembers) { member in
                        LabeledContent(member.name, value: vm.status(for: member.id).label)
                    }
                    Button { answering = true } label: {
                        Label("出欠を回答・変更", systemImage: "checklist")
                    }
                    .buttonStyle(.borderedProminent)
                }
            }

            if vm.canVerify || vm.manageTeam != nil {
                Section("出欠状況") {
                    AttendanceSummaryGrid(summary: vm.summary, selection: $vm.statusFilter)
                }
                .listRowInsets(EdgeInsets(top: 8, leading: 12, bottom: 8, trailing: 12))
            }

            // 管理者向け: 既読統計 + リマインダー送信
            if vm.canVerify {
                Section("既読状況") {
                    LabeledContent("既読", value: "\(vm.readStats.read) / \(vm.readStats.total)")
                    Button { showingReadStatus = true } label: {
                        Label("既読・未読のメンバーを見る", systemImage: "person.2")
                    }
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

            if vm.canVerify || vm.manageTeam != nil {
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
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Text(member.name).font(.subheadline.bold())
                            if vm.isVerified(member.id) {
                                Image(systemName: "checkmark.seal.fill").foregroundStyle(.green).font(.caption)
                            }
                        }
                        Menu {
                            ForEach(AttendanceStatus.allCases) { status in
                                Button(status.label) { Task { await vm.save(memberId: member.id, status: status) } }
                            }
                        } label: {
                            LabeledContent("回答", value: vm.status(for: member.id).label)
                        }
                        .disabled(vm.savingMemberIds.contains(member.id))

                        if let note = vm.notes[member.id], !note.isEmpty {
                            Label(note, systemImage: "note.text")
                                .font(.caption).foregroundStyle(.secondary)
                                .padding(10).frame(maxWidth: .infinity, alignment: .leading)
                                .background(.yellow.opacity(0.08), in: RoundedRectangle(cornerRadius: 10))
                        }
                        Button("備考を編集") { noteMember = member }.font(.caption)

                        // 管理者のみ：出席の検証フラグ
                        if vm.canVerify {
                            HStack {
                                Toggle("出席を確認済み", isOn: Binding(
                                    get: { vm.isVerified(member.id) },
                                    set: { on in Task { await vm.save(memberId: member.id, verified: on) } }
                                ))
                                .disabled(vm.savingMemberIds.contains(member.id))
                                if vm.savingMemberIds.contains(member.id) {
                                    ProgressView().controlSize(.small)
                                }
                            }
                            .font(.caption)
                        }
                    }
                    .padding(.vertical, 2)
                }
            }
            }
        }
        .navigationTitle(event.title)
        .overlay(alignment: .bottom) { ToastView(message: $vm.toast) }
        .navigationBarTitleDisplayMode(.inline)
        .onReceive(NotificationCenter.default.publisher(for: .attendancesDidChange)) { _ in Task { await vm.load() } }
        .onReceive(NotificationCenter.default.publisher(for: .appDataShouldRefresh)) { _ in Task { await vm.load() } }
        .toolbar {
            if let team = vm.manageTeam {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Button { editing = true } label: { Label("編集", systemImage: "pencil") }
                        Button { Task { exportedCSV = await vm.exportCSV().map(EventCSVFile.init) } } label: {
                            Label("出欠CSVを共有", systemImage: "square.and.arrow.up")
                        }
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
        .sheet(item: $exportedCSV) { ActivityShareSheet(items: [$0.url]) }
        .sheet(isPresented: $answering) {
            AttendanceResponseSheet(event: event) { Task { await vm.load(); await vm.loadFamilyContext() } }
        }
        .sheet(item: $noteMember) { member in
            MemberNoteEditor(member: member, vm: vm)
        }
        .sheet(isPresented: $showingReadStatus) { ReadStatusSheet(eventId: event.id) }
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
        .task { await vm.load(); async let permission: Void = vm.loadPermission(); async let family: Void = vm.loadFamilyContext(); _ = await (permission, family) }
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

private struct AttendanceSummaryGrid: View {
    let summary: AttendanceSummary
    @Binding var selection: AttendanceStatus?

    private var values: [(AttendanceStatus, Int, Color)] {
        [(.present, summary.present, .blue), (.late, summary.late, .orange),
         (.earlyLeave, summary.earlyLeave, .yellow), (.absent, summary.absent, .red),
         (.undecided, summary.undecided, .gray)]
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            LazyVGrid(columns: [.init(.flexible()), .init(.flexible())], spacing: 10) {
                ForEach(values, id: \.0) { status, count, color in
                    Button { selection = selection == status ? nil : status } label: {
                        VStack(spacing: 4) {
                            Text("\(count)").font(.title2.bold()).monospacedDigit()
                            Text(status.label).font(.caption)
                        }
                        .frame(maxWidth: .infinity, minHeight: 64)
                        .background(color.opacity(selection == status ? 0.28 : 0.12), in: RoundedRectangle(cornerRadius: 12))
                        .foregroundStyle(color)
                    }.buttonStyle(.plain)
                }
            }
            Text("回答 \(summary.responded) / \(summary.total)").font(.subheadline.bold()).monospacedDigit()
        }
    }
}

private struct MemberNoteEditor: View {
    let member: Member
    @ObservedObject var vm: EventDetailViewModel
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                Section("備考") {
                    TextEditor(text: Binding(get: { vm.notes[member.id] ?? "" }, set: { vm.notes[member.id] = $0 }))
                        .frame(minHeight: 140)
                }
            }
            .navigationTitle(member.name)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("キャンセル") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") { Task { await vm.save(memberId: member.id); dismiss() } }
                }
            }
        }
    }
}

private struct EventCSVFile: Identifiable {
    let id = UUID()
    let url: URL
}
