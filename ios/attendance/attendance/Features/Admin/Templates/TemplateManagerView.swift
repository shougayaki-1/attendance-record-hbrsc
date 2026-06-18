import SwiftUI
import Combine
import Supabase

@MainActor
final class TemplateManagerViewModel: ObservableObject {
    let team: ManageableTeam

    @Published var eventTemplates: [EventTemplate] = []
    @Published var locationTemplates: [LocationTemplate] = []
    @Published var descriptionTemplates: [DescriptionTemplate] = []
    @Published var announcementTemplates: [AnnouncementTemplate] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var toast: String?

    init(team: ManageableTeam) { self.team = team }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            async let eventTpl: [EventTemplate] = supabase
                .from("event_templates")
                .select("id,team_id,name,title,event_type,start_time,end_time,location,location_address,location_latitude,location_longitude,description,target_weekday")
                .eq("team_id", value: team.id).order("name", ascending: true).execute().value
            async let locTpl: [LocationTemplate] = supabase
                .from("location_templates")
                .select("id,team_id,name,url,address,latitude,longitude")
                .eq("team_id", value: team.id).order("name", ascending: true).execute().value
            async let descTpl: [DescriptionTemplate] = supabase
                .from("description_templates")
                .select("id,team_id,title,content")
                .eq("team_id", value: team.id).order("title", ascending: true).execute().value
            async let annTpl: [AnnouncementTemplate] = supabase
                .from("announcement_templates")
                .select("id,team_id,title,content")
                .eq("team_id", value: team.id).order("title", ascending: true).execute().value

            let (e, l, d, a) = try await (eventTpl, locTpl, descTpl, annTpl)
            eventTemplates = e; locationTemplates = l; descriptionTemplates = d; announcementTemplates = a
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func finish(insertedNew: Bool) async {
        toast = insertedNew ? AppMessages.created : AppMessages.updated
        await load()
    }

    // MARK: - イベント雛形

    func saveEvent(id: UUID?, name: String, title: String, eventType: String,
                   startTime: String?, endTime: String?, location: String?,
                   locationAddress: String?, locationLatitude: Double?, locationLongitude: Double?,
                   description: String?, targetWeekday: Int?) async {
        struct P: Encodable {
            let team_id: UUID; let name: String; let title: String; let event_type: String
            let start_time: String?; let end_time: String?; let location: String?
            let location_address: String?; let location_latitude: Double?; let location_longitude: Double?
            let description: String?; let target_weekday: Int?
        }
        let p = P(team_id: team.id, name: name, title: title, event_type: eventType,
                  start_time: startTime, end_time: endTime, location: location,
                  location_address: locationAddress, location_latitude: locationLatitude, location_longitude: locationLongitude,
                  description: description, target_weekday: targetWeekday)
        await run(id: id, table: "event_templates", payload: p)
    }

    func deleteEvent(_ tpl: EventTemplate) async { await delete(id: tpl.id, table: "event_templates") }

    // MARK: - 場所

    func saveLocation(id: UUID?, value: LocationValue) async {
        struct P: Encodable {
            let team_id: UUID; let name: String; let url: String?; let address: String?
            let latitude: Double?; let longitude: Double?
        }
        await run(id: id, table: "location_templates", payload: P(
            team_id: team.id, name: value.name, url: value.externalURL.trimmed.isEmpty ? nil : value.externalURL,
            address: value.address.trimmed.isEmpty ? nil : value.address,
            latitude: value.latitude, longitude: value.longitude
        ))
    }

    func deleteLocation(_ tpl: LocationTemplate) async { await delete(id: tpl.id, table: "location_templates") }

    // MARK: - 定型文

    func saveDescription(id: UUID?, title: String, content: String) async {
        struct P: Encodable { let team_id: UUID; let title: String; let content: String }
        await run(id: id, table: "description_templates", payload: P(team_id: team.id, title: title, content: content))
    }

    func deleteDescription(_ tpl: DescriptionTemplate) async { await delete(id: tpl.id, table: "description_templates") }

    // MARK: - お知らせ雛形

    func saveAnnouncement(id: UUID?, title: String, content: String) async {
        struct P: Encodable { let team_id: UUID; let title: String; let content: String }
        await run(id: id, table: "announcement_templates", payload: P(team_id: team.id, title: title, content: content))
    }

    func deleteAnnouncement(_ tpl: AnnouncementTemplate) async { await delete(id: tpl.id, table: "announcement_templates") }

    // MARK: - 共通 insert/update/delete（RLS manage 下で owner/admin/manager のみ）

    private func run<P: Encodable>(id: UUID?, table: String, payload: P) async {
        do {
            if let id {
                try await supabase.from(table).update(payload).eq("id", value: id).execute()
            } else {
                try await supabase.from(table).insert(payload).execute()
            }
            await finish(insertedNew: id == nil)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func delete(id: UUID, table: String) async {
        do {
            try await supabase.from(table).delete().eq("id", value: id).execute()
            toast = AppMessages.deleted
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

struct TemplateManagerView: View {
    @StateObject private var vm: TemplateManagerViewModel
    @State private var category: Category = .event

    // 編集対象（EditBox.value が nil = 新規追加）
    @State private var editingEvent: EditBox<EventTemplate>?
    @State private var editingLocation: EditBox<LocationTemplate>?
    @State private var editingDescription: EditBox<DescriptionTemplate>?
    @State private var editingAnnouncement: EditBox<AnnouncementTemplate>?
    @State private var confirm: ConfirmAction?

    enum Category: String, CaseIterable, Identifiable {
        case event = "イベント"
        case location = "場所"
        case description = "定型文"
        case announcement = "お知らせ"
        var id: String { rawValue }
    }

    init(team: ManageableTeam) {
        _vm = StateObject(wrappedValue: TemplateManagerViewModel(team: team))
    }

    var body: some View {
        VStack(spacing: 0) {
            Picker("種類", selection: $category) {
                ForEach(Category.allCases) { Text($0.rawValue).tag($0) }
            }
            .pickerStyle(.segmented)
            .padding(.horizontal).padding(.vertical, 8)

            List {
                switch category {
                case .event: eventSection
                case .location: locationSection
                case .description: descriptionSection
                case .announcement: announcementSection
                }
            }
        }
        .navigationTitle("雛形管理")
        .navigationBarTitleDisplayMode(.inline)
        .overlay { if vm.isLoading { ProgressView() } }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { addNew() } label: { Image(systemName: "plus") }
            }
        }
        .sheet(item: $editingEvent) { box in
            EventTemplateForm(team: vm.team, editing: box.value) { result in
                Task {
                    await vm.saveEvent(
                        id: box.value?.id, name: result.name, title: result.title,
                        eventType: result.eventType, startTime: result.startTime, endTime: result.endTime,
                        location: result.location, locationAddress: result.locationValue.address,
                        locationLatitude: result.locationValue.latitude, locationLongitude: result.locationValue.longitude,
                        description: result.description, targetWeekday: result.targetWeekday
                    )
                }
            }
        }
        .sheet(item: $editingLocation) { box in
            LocationTemplateForm(editing: box.value) { value in
                Task { await vm.saveLocation(id: box.value?.id, value: value) }
            }
        }
        .sheet(item: $editingDescription) { box in
            TextTemplateForm(navTitle: "定型文", contentLabel: "内容",
                             title: box.value?.title ?? "", content: box.value?.content ?? "") { title, content in
                Task { await vm.saveDescription(id: box.value?.id, title: title, content: content) }
            }
        }
        .sheet(item: $editingAnnouncement) { box in
            TextTemplateForm(navTitle: "お知らせ雛形", contentLabel: "本文",
                             title: box.value?.title ?? "", content: box.value?.content ?? "") { title, content in
                Task { await vm.saveAnnouncement(id: box.value?.id, title: title, content: content) }
            }
        }
        .confirmDialog($confirm)
        .overlay(alignment: .bottom) { ToastView(message: $vm.toast) }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
        .task { await vm.load() }
    }

    private func addNew() {
        switch category {
        case .event: editingEvent = EditBox(value: nil)
        case .location: editingLocation = EditBox(value: nil)
        case .description: editingDescription = EditBox(value: nil)
        case .announcement: editingAnnouncement = EditBox(value: nil)
        }
    }

    @ViewBuilder private var eventSection: some View {
        if vm.eventTemplates.isEmpty, !vm.isLoading {
            ContentUnavailableView("イベント雛形がありません", systemImage: "doc.on.doc")
        }
        ForEach(vm.eventTemplates) { tpl in
            Button { editingEvent = EditBox(value: tpl) } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text(tpl.name).font(.headline).foregroundStyle(.primary)
                    Text(tpl.title).font(.caption).foregroundStyle(.secondary)
                }
            }
            .swipeActions {
                Button(role: .destructive) { confirmDelete(tpl.name) { await vm.deleteEvent(tpl) } }
                    label: { Label("削除", systemImage: "trash") }
            }
        }
    }

    @ViewBuilder private var locationSection: some View {
        if vm.locationTemplates.isEmpty, !vm.isLoading {
            ContentUnavailableView("場所がありません", systemImage: "mappin.and.ellipse")
        }
        ForEach(vm.locationTemplates) { tpl in
            Button { editingLocation = EditBox(value: tpl) } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text(tpl.name).font(.headline).foregroundStyle(.primary)
                    if let url = tpl.url, !url.isEmpty {
                        Text(url).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                    }
                }
            }
            .swipeActions {
                Button(role: .destructive) { confirmDelete(tpl.name) { await vm.deleteLocation(tpl) } }
                    label: { Label("削除", systemImage: "trash") }
            }
        }
    }

    @ViewBuilder private var descriptionSection: some View {
        if vm.descriptionTemplates.isEmpty, !vm.isLoading {
            ContentUnavailableView("定型文がありません", systemImage: "text.alignleft")
        }
        ForEach(vm.descriptionTemplates) { tpl in
            Button { editingDescription = EditBox(value: tpl) } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text(tpl.title).font(.headline).foregroundStyle(.primary)
                    Text(tpl.content).font(.caption).foregroundStyle(.secondary).lineLimit(2)
                }
            }
            .swipeActions {
                Button(role: .destructive) { confirmDelete(tpl.title) { await vm.deleteDescription(tpl) } }
                    label: { Label("削除", systemImage: "trash") }
            }
        }
    }

    @ViewBuilder private var announcementSection: some View {
        if vm.announcementTemplates.isEmpty, !vm.isLoading {
            ContentUnavailableView("お知らせ雛形がありません", systemImage: "megaphone")
        }
        ForEach(vm.announcementTemplates) { tpl in
            Button { editingAnnouncement = EditBox(value: tpl) } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text(tpl.title).font(.headline).foregroundStyle(.primary)
                    Text(tpl.content).font(.caption).foregroundStyle(.secondary).lineLimit(2)
                }
            }
            .swipeActions {
                Button(role: .destructive) { confirmDelete(tpl.title) { await vm.deleteAnnouncement(tpl) } }
                    label: { Label("削除", systemImage: "trash") }
            }
        }
    }

    private func confirmDelete(_ name: String, _ action: @escaping () async -> Void) {
        confirm = ConfirmAction(
            title: AppMessages.confirmDelete(name),
            buttonTitle: "削除", action: { Task { await action() } }
        )
    }
}

// MARK: - フォーム

/// 場所テンプレート（名前＋地図URL）。
private struct LocationTemplateForm: View {
    let editing: LocationTemplate?
    let onSave: (LocationValue) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var url = ""
    @State private var address = ""
    @State private var latitude: Double?
    @State private var longitude: Double?
    @State private var showingMap = false

    var body: some View {
        NavigationStack {
            Form {
                TextField("場所名", text: $name)
                TextField("地図URL（任意）", text: $url)
                    .keyboardType(.URL).textInputAutocapitalization(.never)
                Button { showingMap = true } label: {
                    LabeledContent("地図から選択", value: address.isEmpty ? "未設定" : address)
                }
                if latitude != nil { LocationPreview(value: locationBinding.wrappedValue) }
            }
            .navigationTitle(editing == nil ? "場所を追加" : "場所を編集")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { formToolbar(canSave: !name.trimmed.isEmpty, dismiss: dismiss) {
                onSave(locationBinding.wrappedValue); dismiss()
            } }
            .onAppear {
                if let e = editing { name = e.name; url = e.url ?? ""; address = e.address ?? ""; latitude = e.latitude; longitude = e.longitude }
            }
            .sheet(isPresented: $showingMap) { LocationPickerSheet(value: locationBinding) }
        }
    }

    private var locationBinding: Binding<LocationValue> {
        Binding(get: { LocationValue(name: name, address: address, latitude: latitude, longitude: longitude, externalURL: url) }, set: {
            name = $0.name; address = $0.address; latitude = $0.latitude; longitude = $0.longitude; url = $0.externalURL
        })
    }
}

/// タイトル＋本文（定型文・お知らせ雛形で共用）。
private struct TextTemplateForm: View {
    let navTitle: String
    let contentLabel: String
    @State var title: String
    @State var content: String
    let onSave: (_ title: String, _ content: String) -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                TextField("タイトル", text: $title)
                TextField(contentLabel, text: $content, axis: .vertical).lineLimit(4...12)
            }
            .navigationTitle(navTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { formToolbar(canSave: !title.trimmed.isEmpty && !content.trimmed.isEmpty, dismiss: dismiss) {
                onSave(title.trimmed, content.trimmed); dismiss()
            } }
        }
    }
}

/// イベント雛形フォーム。
private struct EventTemplateForm: View {
    struct Result {
        let name: String; let title: String; let eventType: String
        let startTime: String?; let endTime: String?
        let location: String?; let locationValue: LocationValue
        let description: String?; let targetWeekday: Int?
    }
    let team: ManageableTeam
    let editing: EventTemplate?
    let onSave: (Result) -> Void
    @Environment(\.dismiss) private var dismiss

    @State private var name = ""
    @State private var title = ""
    @State private var eventType = ""
    @State private var hasStart = false
    @State private var startTime = Date()
    @State private var hasEnd = false
    @State private var endTime = Date()
    @State private var location = ""
    @State private var detail = ""
    @State private var locationAddress = ""
    @State private var locationLatitude: Double?
    @State private var locationLongitude: Double?
    @State private var showingMap = false
    @State private var hasWeekday = false
    @State private var weekday = 1   // 0=日..6=土

    private let weekdaySymbols = ["日", "月", "火", "水", "木", "金", "土"]

    var body: some View {
        NavigationStack {
            Form {
                Section("基本") {
                    TextField("管理名（例: 通常練習）", text: $name)
                    TextField("イベント名（例: 練習）", text: $title)
                    Picker("種別", selection: $eventType) {
                        ForEach(team.eventTypes, id: \.self) { Text($0).tag($0) }
                    }
                }
                Section("時間（任意）") {
                    Toggle("開始時間を追加", isOn: $hasStart)
                    if hasStart { DatePicker("開始", selection: $startTime, displayedComponents: .hourAndMinute) }
                    Toggle("終了時間を追加", isOn: $hasEnd)
                    if hasEnd { DatePicker("終了", selection: $endTime, displayedComponents: .hourAndMinute) }
                }
                Section("デフォルト曜日（任意）") {
                    Toggle("曜日を追加", isOn: $hasWeekday)
                    if hasWeekday {
                        Picker("曜日", selection: $weekday) {
                            ForEach(0..<7, id: \.self) { Text(weekdaySymbols[$0]).tag($0) }
                        }
                        .pickerStyle(.segmented)
                    }
                }
                Section("場所・詳細（任意）") {
                    TextField("場所", text: $location)
                    Button { showingMap = true } label: {
                        LabeledContent("地図から選択", value: locationAddress.isEmpty ? "未設定" : locationAddress)
                    }
                    if locationLatitude != nil { LocationPreview(value: locationBinding.wrappedValue) }
                    TextField("詳細・持ち物", text: $detail, axis: .vertical).lineLimit(3...8)
                }
            }
            .navigationTitle(editing == nil ? "イベント雛形を追加" : "イベント雛形を編集")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                formToolbar(canSave: !name.trimmed.isEmpty && !title.trimmed.isEmpty, dismiss: dismiss) {
                    onSave(Result(
                        name: name.trimmed, title: title.trimmed, eventType: eventType,
                        startTime: hasStart ? timeString(startTime) : nil,
                        endTime: hasEnd ? timeString(endTime) : nil,
                        location: location.trimmed.isEmpty ? nil : location.trimmed,
                        locationValue: locationBinding.wrappedValue,
                        description: detail.trimmed.isEmpty ? nil : detail.trimmed,
                        targetWeekday: hasWeekday ? weekday : nil
                    ))
                    dismiss()
                }
            }
            .onAppear { populate() }
            .sheet(isPresented: $showingMap) { LocationPickerSheet(value: locationBinding) }
        }
    }

    private func populate() {
        eventType = team.eventTypes.first ?? "練習"
        guard let e = editing else { return }
        name = e.name; title = e.title
        if let t = e.eventType, team.eventTypes.contains(t) { eventType = t }
        if let s = parseTime(e.startTime) { hasStart = true; startTime = s }
        if let en = parseTime(e.endTime) { hasEnd = true; endTime = en }
        location = e.location ?? ""; locationAddress = e.locationAddress ?? ""
        locationLatitude = e.locationLatitude; locationLongitude = e.locationLongitude
        detail = e.description ?? ""
        if let w = e.targetWeekday { hasWeekday = true; weekday = w }
    }

    private var locationBinding: Binding<LocationValue> {
        Binding(get: { LocationValue(name: location, address: locationAddress, latitude: locationLatitude, longitude: locationLongitude, externalURL: "") }, set: {
            location = $0.name; locationAddress = $0.address; locationLatitude = $0.latitude; locationLongitude = $0.longitude
        })
    }

    private func timeString(_ date: Date) -> String {
        let c = Calendar.current.dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d:00", c.hour ?? 0, c.minute ?? 0)
    }

    private func parseTime(_ s: String?) -> Date? {
        guard let s else { return nil }
        let parts = s.split(separator: ":").compactMap { Int($0) }
        guard parts.count >= 2 else { return nil }
        var c = Calendar.current.dateComponents([.year, .month, .day], from: Date())
        c.hour = parts[0]; c.minute = parts[1]
        return Calendar.current.date(from: c)
    }
}

// MARK: - 共通ヘルパー

/// 編集対象を sheet(item:) で扱うためのラッパー（nil=新規も Identifiable にする）。
private struct EditBox<T>: Identifiable {
    let id = UUID()
    let value: T?
}

private extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}

@ToolbarContentBuilder
private func formToolbar(canSave: Bool, dismiss: DismissAction, onSave: @escaping () -> Void) -> some ToolbarContent {
    ToolbarItem(placement: .cancellationAction) { Button("キャンセル") { dismiss() } }
    ToolbarItem(placement: .confirmationAction) { Button("保存", action: onSave).disabled(!canSave) }
}
