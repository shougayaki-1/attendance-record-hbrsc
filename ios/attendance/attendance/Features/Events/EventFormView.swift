import SwiftUI
import Combine
import Supabase
import UniformTypeIdentifiers

@MainActor
final class EventFormViewModel: ObservableObject {
    // 対象組織（管理タブで選択済み。フォーム内では読み取り専用）
    let team: ManageableTeam
    let editingEvent: Event?

    @Published var title = ""
    @Published var eventType = ""
    @Published var startAt = Date()
    @Published var hasEnd = false
    @Published var endAt = Date().addingTimeInterval(60 * 60)
    @Published var location = ""
    @Published var locationUrl = ""
    @Published var locationAddress = ""
    @Published var locationLatitude: Double?
    @Published var locationLongitude: Double?
    @Published var detail = ""

    @Published var isScheduled = false          // 予約投稿
    @Published var scheduledAt = Date()
    @Published var hasDeadline = false           // 回答期限
    @Published var responseDeadline = Date()
    @Published var allowLateAnswer = false

    // 繰り返し（一括）作成
    @Published var isRecurring = false
    @Published var repeatStartDate = Date()
    @Published var repeatEndDate = Date().addingTimeInterval(60 * 60 * 24 * 30)
    @Published var selectedWeekdays: Set<Int> = []   // 0=日 ... 6=土

    @Published var groups: [TeamGroup] = []
    @Published var gradYears: [Int] = []
    @Published var selectedGroupIds: Set<UUID> = []
    @Published var selectedGradYears: Set<Int> = []

    // 設定で管理しているテンプレート
    @Published var eventTemplates: [EventTemplate] = []
    @Published var locationTemplates: [LocationTemplate] = []
    @Published var descriptionTemplates: [DescriptionTemplate] = []
    @Published var attachments: [Attachment] = []
    @Published var isUploading = false

    @Published var isSaving = false
    @Published var errorMessage: String?

    var eventTypes: [String] { team.eventTypes }
    var isEditing: Bool { editingEvent != nil }

    init(team: ManageableTeam, editingEvent: Event?) {
        self.team = team
        self.editingEvent = editingEvent
        self.eventType = team.eventTypes.first ?? "練習"
        if let e = editingEvent {
            title = e.title
            eventType = e.eventType ?? team.eventTypes.first ?? "練習"
            startAt = e.startAt
            if let end = e.endAt { hasEnd = true; endAt = end }
            location = e.location ?? ""
            locationUrl = e.locationUrl ?? ""
            locationAddress = e.locationAddress ?? ""
            locationLatitude = e.locationLatitude
            locationLongitude = e.locationLongitude
            detail = e.description ?? ""
            selectedGroupIds = Set(e.targetGroupIds ?? [])
            selectedGradYears = Set(e.targetGradYears ?? [])
            attachments = e.attachments ?? []
            if let deadline = e.responseDeadline { hasDeadline = true; responseDeadline = deadline }
            allowLateAnswer = e.allowLateAnswer ?? false
        }
    }

    var canSave: Bool {
        guard !title.trimmingCharacters(in: .whitespaces).isEmpty else { return false }
        if isRecurring {
            return !selectedWeekdays.isEmpty && repeatEndDate >= repeatStartDate
        }
        return true
    }

    /// 対象候補（グループ・学年）とテンプレートを読み込む。
    func loadTargets() async {
        do {
            async let groupsTask: [TeamGroup] = supabase
                .from("groups").select("id,team_id,name")
                .eq("team_id", value: team.id)
                .order("name", ascending: true)
                .execute().value

            struct GradRow: Decodable { let graduation_year: Int? }
            async let gradRowsTask: [GradRow] = supabase
                .from("members").select("graduation_year")
                .eq("team_id", value: team.id)
                .eq("status", value: "active")
                .execute().value

            async let eventTplTask: [EventTemplate] = supabase
                .from("event_templates")
                .select("id,team_id,name,title,event_type,start_time,end_time,location,location_address,location_latitude,location_longitude,description,target_weekday")
                .eq("team_id", value: team.id)
                .order("name", ascending: true)
                .execute().value

            async let locTplTask: [LocationTemplate] = supabase
                .from("location_templates")
                .select("id,team_id,name,url,address,latitude,longitude")
                .eq("team_id", value: team.id)
                .order("name", ascending: true)
                .execute().value

            async let descTplTask: [DescriptionTemplate] = supabase
                .from("description_templates")
                .select("id,team_id,title,content")
                .eq("team_id", value: team.id)
                .order("title", ascending: true)
                .execute().value

            let (groups, gradRows, eventTpl, locTpl, descTpl) =
                try await (groupsTask, gradRowsTask, eventTplTask, locTplTask, descTplTask)
            self.groups = groups
            self.gradYears = Set(gradRows.compactMap(\.graduation_year)).sorted()
            self.eventTemplates = eventTpl
            self.locationTemplates = locTpl
            self.descriptionTemplates = descTpl
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    // MARK: - テンプレート適用

    /// "HH:mm" / "HH:mm:ss" を startAt/endAt の時刻として反映する。
    private func applyTime(_ string: String?, to date: Date) -> Date? {
        guard let string else { return nil }
        let parts = string.split(separator: ":").compactMap { Int($0) }
        guard parts.count >= 2 else { return nil }
        var c = Calendar.current.dateComponents([.year, .month, .day], from: date)
        c.hour = parts[0]; c.minute = parts[1]
        return Calendar.current.date(from: c)
    }

    /// イベント雛形を適用（Web の applyEventTemplate 相当）。
    func applyEventTemplate(_ tpl: EventTemplate) {
        title = tpl.title
        if let type = tpl.eventType, eventTypes.contains(type) { eventType = type }
        if let s = applyTime(tpl.startTime, to: startAt) { startAt = s }
        if let e = applyTime(tpl.endTime, to: hasEnd ? endAt : startAt) {
            hasEnd = true; endAt = e
        }
        if let loc = tpl.location, !loc.isEmpty { location = loc }
        locationAddress = tpl.locationAddress ?? ""
        locationLatitude = tpl.locationLatitude
        locationLongitude = tpl.locationLongitude
        if let desc = tpl.description, !desc.isEmpty { detail = desc }

        // デフォルト曜日: 繰り返しなら対象曜日に追加、単発なら次の該当日へ。
        if let weekday = tpl.targetWeekday {
            if isRecurring {
                selectedWeekdays.insert(weekday)
            } else {
                startAt = nextDate(weekday: weekday, timeFrom: startAt)
            }
        }
    }

    /// 場所テンプレートを適用（名前＋地図URL）。
    func applyLocationTemplate(_ loc: LocationTemplate) {
        location = loc.name
        locationUrl = loc.url ?? ""
        locationAddress = loc.address ?? ""
        locationLatitude = loc.latitude
        locationLongitude = loc.longitude
    }

    /// 定型文を説明欄へ追記する。
    func insertDescription(_ content: String) {
        detail = detail.isEmpty ? content : "\(detail)\n\(content)"
    }

    /// 指定曜日(0=日..6=土)の直近の日付に、現在の時刻を載せて返す。
    private func nextDate(weekday: Int, timeFrom: Date) -> Date {
        let cal = Calendar.current
        for offset in 0..<7 {
            guard let day = cal.date(byAdding: .day, value: offset, to: Date()) else { continue }
            if (cal.component(.weekday, from: day) - 1) == weekday {
                return applyTime(timeString(from: timeFrom), to: day) ?? day
            }
        }
        return timeFrom
    }

    private func timeString(from date: Date) -> String {
        let c = Calendar.current.dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d", c.hour ?? 0, c.minute ?? 0)
    }

    // MARK: - 保存

    func save() async -> Bool {
        if isRecurring { return await saveRecurring() }
        return await saveSingle()
    }

    func upload(_ url: URL) async {
        isUploading = true
        defer { isUploading = false }
        do { attachments.append(try await APIClient.upload("/api/files", fileURL: url, teamId: team.id)) }
        catch { errorMessage = error.localizedDescription }
    }

    func removeAttachment(_ file: Attachment) async {
        struct Payload: Encodable { let teamId: UUID; let fileId: String }
        do {
            struct Response: Decodable { let success: Bool }
            let _: Response = try await APIClient.send("/api/files", method: "DELETE", body: Payload(teamId: team.id, fileId: file.id))
            attachments.removeAll { $0.id == file.id }
        } catch { errorMessage = error.localizedDescription }
    }

    private func saveSingle() async -> Bool {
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
            let locationAddress: String?
            let locationLatitude: Double?
            let locationLongitude: Double?
            let description: String?
            let scheduledAt: String
            let responseDeadline: String?
            let allowLateAnswer: Bool
            let targetGradYears: [Int]?
            let targetGroupIds: [UUID]?
            let attachments: String
        }
        let payload = Payload(
            teamId: team.id,
            title: title.trimmingCharacters(in: .whitespacesAndNewlines),
            eventType: eventType,
            startAt: iso.string(from: startAt),
            endAt: hasEnd ? iso.string(from: endAt) : nil,
            location: clean(location),
            locationUrl: clean(locationUrl),
            locationAddress: clean(locationAddress),
            locationLatitude: locationLatitude,
            locationLongitude: locationLongitude,
            description: clean(detail),
            scheduledAt: iso.string(from: isScheduled ? scheduledAt : Date()),
            responseDeadline: hasDeadline ? iso.string(from: responseDeadline) : nil,
            allowLateAnswer: allowLateAnswer,
            targetGradYears: selectedGradYears.isEmpty ? nil : Array(selectedGradYears).sorted(),
            targetGroupIds: selectedGroupIds.isEmpty ? nil : Array(selectedGroupIds),
            attachments: (try? String(data: JSONEncoder().encode(attachments), encoding: .utf8)) ?? "[]"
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

    /// 繰り返し作成。曜日条件に合う各日のイベントを RLS 経由で一括 insert する。
    /// Web の createRecurringEvents と同様に通知は送らない（静かに作成）。
    private func saveRecurring() async -> Bool {
        isSaving = true
        defer { isSaving = false }

        let cal = Calendar.current
        let iso = ISO8601DateFormatter()
        let duration = hasEnd ? endAt.timeIntervalSince(startAt) : nil
        let deadlineOffset = hasDeadline ? responseDeadline.timeIntervalSince(startAt) : nil

        struct Row: Encodable {
            let team_id: UUID
            let title: String
            let event_type: String
            let start_at: String
            let end_at: String?
            let location: String?
            let location_url: String?
            let location_address: String?
            let location_latitude: Double?
            let location_longitude: Double?
            let description: String?
            let response_deadline: String?
            let allow_late_answer: Bool
            let target_grad_years: [Int]?
            let target_group_ids: [UUID]?
        }

        let cleanTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)
        let grad = selectedGradYears.isEmpty ? nil : Array(selectedGradYears).sorted()
        let groupIds = selectedGroupIds.isEmpty ? nil : Array(selectedGroupIds)

        var rows: [Row] = []
        var day = cal.startOfDay(for: repeatStartDate)
        let endDay = cal.startOfDay(for: repeatEndDate)
        var guardCount = 0
        while day <= endDay && rows.count < 60 && guardCount < 366 {
            guardCount += 1
            defer { day = cal.date(byAdding: .day, value: 1, to: day) ?? endDay.addingTimeInterval(1) }
            let weekday0 = cal.component(.weekday, from: day) - 1
            guard selectedWeekdays.contains(weekday0) else { continue }
            guard let start = applyTime(timeString(from: startAt), to: day) else { continue }
            let end = duration.map { start.addingTimeInterval($0) }
            let deadline = deadlineOffset.map { start.addingTimeInterval($0) }
            rows.append(Row(
                team_id: team.id,
                title: cleanTitle,
                event_type: eventType,
                start_at: iso.string(from: start),
                end_at: end.map { iso.string(from: $0) },
                location: clean(location),
                location_url: clean(locationUrl),
                location_address: clean(locationAddress),
                location_latitude: locationLatitude,
                location_longitude: locationLongitude,
                description: clean(detail),
                response_deadline: deadline.map { iso.string(from: $0) },
                allow_late_answer: allowLateAnswer,
                target_grad_years: grad,
                target_group_ids: groupIds
            ))
        }

        guard !rows.isEmpty else {
            errorMessage = "指定された期間と曜日に該当する日がありません"
            return false
        }
        do {
            try await supabase.from("events").insert(rows).execute()
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    private func clean(_ s: String) -> String? {
        let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}

struct EventFormView: View {
    @StateObject private var vm: EventFormViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var confirming = false
    @State private var showingFileImporter = false
    @State private var showingLocationPicker = false
    var onSaved: () -> Void

    private let weekdaySymbols = ["日", "月", "火", "水", "木", "金", "土"]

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
                    if !vm.eventTemplates.isEmpty {
                        Menu {
                            ForEach(vm.eventTemplates) { tpl in
                                Button(tpl.name) { vm.applyEventTemplate(tpl) }
                            }
                        } label: {
                            Label("雛形から入力", systemImage: "doc.on.doc")
                        }
                    }
                }

                Section("基本情報") {
                    TextField("タイトル", text: $vm.title)
                    Picker("種別", selection: $vm.eventType) {
                        ForEach(vm.eventTypes, id: \.self) { Text($0).tag($0) }
                    }
                    if vm.isRecurring {
                        DatePicker("開始時刻", selection: $vm.startAt, displayedComponents: .hourAndMinute)
                    } else {
                        DatePicker("開始", selection: $vm.startAt)
                    }
                    Toggle("終了時刻を追加", isOn: $vm.hasEnd)
                    if vm.hasEnd {
                        DatePicker(
                            "終了", selection: $vm.endAt,
                            displayedComponents: vm.isRecurring ? .hourAndMinute : [.date, .hourAndMinute]
                        )
                    }
                }

                // 繰り返し（新規作成時のみ）
                if !vm.isEditing {
                    Section {
                        Toggle("繰り返し作成", isOn: $vm.isRecurring.animation())
                        if vm.isRecurring {
                            DatePicker("開始日", selection: $vm.repeatStartDate, displayedComponents: .date)
                            DatePicker("終了日", selection: $vm.repeatEndDate, displayedComponents: .date)
                            HStack(spacing: 6) {
                                ForEach(0..<7, id: \.self) { day in
                                    let on = vm.selectedWeekdays.contains(day)
                                    Button {
                                        if on { vm.selectedWeekdays.remove(day) }
                                        else { vm.selectedWeekdays.insert(day) }
                                    } label: {
                                        Text(weekdaySymbols[day])
                                            .font(.subheadline.bold())
                                            .frame(maxWidth: .infinity, minHeight: 36)
                                            .background(on ? Color.accentColor : Color.gray.opacity(0.15),
                                                        in: RoundedRectangle(cornerRadius: 8))
                                            .foregroundStyle(on ? .white : .primary)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                            .padding(.vertical, 2)
                        }
                    } header: {
                        Text("繰り返し")
                    } footer: {
                        if vm.isRecurring {
                            Text("選択した曜日・期間に合わせて最大60件をまとめて作成します（通知は送信されません）。各回の時刻は上の「開始時刻」を使います。")
                        }
                    }
                }

                Section("場所・詳細") {
                    TextField("場所", text: $vm.location)
                    if !vm.locationTemplates.isEmpty {
                        Menu {
                            ForEach(vm.locationTemplates) { loc in
                                Button(loc.name) { vm.applyLocationTemplate(loc) }
                            }
                        } label: {
                            Label("場所の履歴から選択", systemImage: "mappin.and.ellipse")
                        }
                    }
                    TextField("地図URL", text: $vm.locationUrl)
                        .keyboardType(.URL).textInputAutocapitalization(.never)
                    Button { showingLocationPicker = true } label: {
                        LabeledContent("地図から選択", value: vm.locationAddress.isEmpty ? "未設定" : vm.locationAddress)
                    }
                    if vm.locationLatitude != nil {
                        LocationPreview(value: locationBinding.wrappedValue)
                    }
                    TextField("説明", text: $vm.detail, axis: .vertical).lineLimit(3...6)
                    if !vm.descriptionTemplates.isEmpty {
                        Menu {
                            ForEach(vm.descriptionTemplates) { tpl in
                                Button(tpl.title) { vm.insertDescription(tpl.content) }
                            }
                        } label: {
                            Label("定型文を挿入", systemImage: "text.badge.plus")
                        }
                    }
                }

                Section("添付ファイル") {
                    ForEach(vm.attachments) { file in
                        HStack { Label(file.name, systemImage: "doc"); Spacer(); Button(role: .destructive) { Task { await vm.removeAttachment(file) } } label: { Image(systemName: "trash") } }
                    }
                    Button { showingFileImporter = true } label: {
                        Label(vm.isUploading ? "アップロード中…" : "ファイルを添付", systemImage: "paperclip")
                    }.disabled(vm.isUploading)
                    Text("50MB以下の画像、PDF、Office文書、CSV、ZIPに対応します。").font(.caption).foregroundStyle(.secondary)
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

                Section("回答・公開") {
                    // 予約投稿は単発のみ（繰り返しは即時公開）
                    if !vm.isRecurring {
                        Toggle("予約投稿", isOn: $vm.isScheduled)
                        if vm.isScheduled { DatePicker("公開日時", selection: $vm.scheduledAt) }
                    }
                    Toggle("回答期限を追加", isOn: $vm.hasDeadline)
                    if vm.hasDeadline {
                        DatePicker(
                            "回答期限", selection: $vm.responseDeadline,
                            displayedComponents: vm.isRecurring ? .hourAndMinute : [.date, .hourAndMinute]
                        )
                    }
                    Toggle("期限後も回答を許可", isOn: $vm.allowLateAnswer)
                }
            }
            .navigationTitle(vm.isEditing ? "イベント編集" : (vm.isRecurring ? "繰り返し作成" : "イベント作成"))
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
                confirmTitle,
                isPresented: $confirming, titleVisibility: .visible
            ) {
                Button("作成する") { Task { await commit() } }
                Button("キャンセル", role: .cancel) {}
            }
            .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
                Button("OK") { vm.errorMessage = nil }
            } message: { Text(vm.errorMessage ?? "") }
            .task { await vm.loadTargets() }
            .fileImporter(isPresented: $showingFileImporter, allowedContentTypes: [.image, .pdf, .plainText, .commaSeparatedText, .archive, .data]) { result in
                if case .success(let url) = result { Task { await vm.upload(url) } }
                else if case .failure(let error) = result { vm.errorMessage = error.localizedDescription }
            }
            .sheet(isPresented: $showingLocationPicker) {
                LocationPickerSheet(value: locationBinding)
            }
        }
    }

    private var locationBinding: Binding<LocationValue> {
        Binding(
            get: { LocationValue(name: vm.location, address: vm.locationAddress, latitude: vm.locationLatitude, longitude: vm.locationLongitude, externalURL: vm.locationUrl) },
            set: {
                vm.location = $0.name; vm.locationAddress = $0.address
                vm.locationLatitude = $0.latitude; vm.locationLongitude = $0.longitude
                vm.locationUrl = $0.externalURL
            }
        )
    }

    private var confirmTitle: String {
        vm.isRecurring
            ? "「\(vm.team.name)」に繰り返しイベントをまとめて作成しますか？"
            : "「\(vm.team.name)」にこのイベントを作成しますか？"
    }

    private func commit() async {
        if await vm.save() {
            onSaved()
            dismiss()
        }
    }
}
