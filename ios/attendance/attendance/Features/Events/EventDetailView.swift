import SwiftUI
import Combine
import Supabase

@MainActor
final class EventDetailViewModel: ObservableObject {
    @Published var summary: AttendanceSummary = .empty
    @Published var members: [Member] = []
    @Published var attendances: [UUID: Attendance] = [:] // member_id -> Attendance
    @Published var notes: [UUID: String] = [:]            // member_id -> 編集中メモ
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let event: Event
    init(event: Event) { self.event = event }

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

    func status(for memberId: UUID) -> AttendanceStatus {
        attendances[memberId]?.status ?? .undecided
    }

    /// 出欠とメモを upsert（unique 制約 event_id,member_id を利用）。
    /// status を省略すると現在の回答を維持する。
    func save(memberId: UUID, status: AttendanceStatus? = nil) async {
        let newStatus = status ?? self.status(for: memberId)
        let note = notes[memberId]?.trimmingCharacters(in: .whitespacesAndNewlines)
        struct Payload: Encodable {
            let event_id: UUID
            let member_id: UUID
            let status: String
            let note: String?
            let updated_at: String
        }
        let payload = Payload(
            event_id: event.id,
            member_id: memberId,
            status: newStatus.rawValue,
            note: (note?.isEmpty == true) ? nil : note,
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
    @State private var calendarMessage: String?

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
                    Text(desc).font(.callout).foregroundStyle(.secondary)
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

            Section("回答") {
                ForEach(vm.members) { member in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(member.name).font(.subheadline.bold())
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
                    }
                    .padding(.vertical, 2)
                }
            }
        }
        .navigationTitle(event.title)
        .navigationBarTitleDisplayMode(.inline)
        .overlay { if vm.isLoading && vm.members.isEmpty { ProgressView() } }
        .task { await vm.load() }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
        .alert("カレンダー", isPresented: .constant(calendarMessage != nil)) {
            Button("OK") { calendarMessage = nil }
        } message: { Text(calendarMessage ?? "") }
    }
}
