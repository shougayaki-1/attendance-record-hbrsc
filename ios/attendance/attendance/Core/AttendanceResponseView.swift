import SwiftUI
import Combine
import Supabase

struct LinkedFamilyMember: Decodable, Identifiable, Hashable {
    let id: UUID
    let name: String
    let teamId: UUID
    let teamName: String
    let graduationYear: Int?
    let status: String
    let groupIds: [UUID]
}

private struct LinkedFamily: Decodable { let children: [LinkedFamilyMember] }
private struct LinkedFamilyResponse: Decodable { let family: LinkedFamily? }

enum FamilyAttendanceLoader {
    static func members() async throws -> [LinkedFamilyMember] {
        let response: LinkedFamilyResponse = try await APIClient.send(
            "/api/family", method: "GET", body: Optional<EmptyAPIRequest>.none
        )
        return response.family?.children.filter { $0.status == "active" } ?? []
    }

    static func attendances(eventIds: [UUID], memberIds: [UUID]) async throws -> [Attendance] {
        guard !eventIds.isEmpty, !memberIds.isEmpty else { return [] }
        return try await supabase.from("attendances")
            .select("id,event_id,member_id,status,note,is_verified,updated_at")
            .in("event_id", values: eventIds).in("member_id", values: memberIds)
            .execute().value
    }

    static func isTarget(_ member: LinkedFamilyMember, for event: Event) -> Bool {
        let years = event.targetGradYears ?? []
        let groups = event.targetGroupIds ?? []
        if years.isEmpty && groups.isEmpty { return true }
        return member.graduationYear.map(years.contains) == true || !Set(member.groupIds).isDisjoint(with: groups)
    }
}

@MainActor
private final class AttendanceResponseViewModel: ObservableObject {
    let event: Event
    @Published var members: [LinkedFamilyMember] = []
    @Published var statuses: [UUID: AttendanceStatus] = [:]
    @Published var notes: [UUID: String] = [:]
    @Published var isLoading = false
    @Published var savingMemberId: UUID?
    @Published var errorMessage: String?
    @Published var message: String?

    init(event: Event) { self.event = event }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let allMembers = try await FamilyAttendanceLoader.members()
            members = allMembers.filter { $0.teamId == event.teamId && FamilyAttendanceLoader.isTarget($0, for: event) }
            let rows = try await FamilyAttendanceLoader.attendances(eventIds: [event.id], memberIds: members.map(\.id))
            statuses = Dictionary(uniqueKeysWithValues: rows.map { ($0.memberId, $0.status) })
            notes = Dictionary(uniqueKeysWithValues: rows.map { ($0.memberId, $0.note ?? "") })
            if !members.isEmpty {
                struct ReadRow: Encodable { let event_id: UUID; let member_id: UUID; let read_at: String }
                let now = ISO8601DateFormatter().string(from: .now)
                try? await supabase.from("event_reads").upsert(
                    members.map { ReadRow(event_id: event.id, member_id: $0.id, read_at: now) },
                    onConflict: "event_id,member_id"
                ).execute()
            }
        } catch { errorMessage = error.localizedDescription }
    }

    func save(member: LinkedFamilyMember) async {
        savingMemberId = member.id
        defer { savingMemberId = nil }
        struct Payload: Encodable { let memberId: UUID; let status: String; let note: String? }
        do {
            struct Response: Decodable { let success: Bool }
            let note = notes[member.id]?.trimmingCharacters(in: .whitespacesAndNewlines)
            let _: Response = try await APIClient.send(
                "/api/events/\(event.id.uuidString.lowercased())/attendance", method: "PUT",
                body: Payload(memberId: member.id, status: (statuses[member.id] ?? .undecided).rawValue,
                              note: note?.isEmpty == true ? nil : note)
            )
            message = "\(member.name)さんの回答を保存しました"
        } catch { errorMessage = error.localizedDescription }
    }
}

struct AttendanceResponseSheet: View {
    @StateObject private var vm: AttendanceResponseViewModel
    @Environment(\.dismiss) private var dismiss
    var onSaved: () -> Void

    init(event: Event, onSaved: @escaping () -> Void = {}) {
        _vm = StateObject(wrappedValue: AttendanceResponseViewModel(event: event))
        self.onSaved = onSaved
    }

    var body: some View {
        NavigationStack {
            List {
                if vm.members.isEmpty, !vm.isLoading {
                    ContentUnavailableView("回答対象のメンバーはいません", systemImage: "person.crop.circle.badge.questionmark")
                }
                ForEach(vm.members) { member in
                    Section(member.name) {
                        LazyVGrid(columns: [.init(.flexible()), .init(.flexible())], spacing: 10) {
                            ForEach([AttendanceStatus.present, .late, .earlyLeave, .absent]) { status in
                                Button {
                                    vm.statuses[member.id] = status
                                } label: {
                                    Label(status.label, systemImage: statusIcon(status))
                                        .frame(maxWidth: .infinity, minHeight: 44)
                                        .background(vm.statuses[member.id] == status ? Color.accentColor : Color.secondary.opacity(0.12), in: RoundedRectangle(cornerRadius: 10))
                                        .foregroundStyle(vm.statuses[member.id] == status ? .white : .primary)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        Button("未回答に戻す") { vm.statuses[member.id] = .undecided }
                            .font(.caption)
                        TextEditor(text: Binding(
                            get: { vm.notes[member.id] ?? "" },
                            set: { vm.notes[member.id] = $0 }
                        ))
                        .frame(minHeight: 72)
                        .overlay(alignment: .topLeading) {
                            if (vm.notes[member.id] ?? "").isEmpty {
                                Text("備考（遅刻・早退の時間や理由など）").foregroundStyle(.tertiary).padding(.top, 8).allowsHitTesting(false)
                            }
                        }
                        Button {
                            Task { await vm.save(member: member); onSaved() }
                        } label: {
                            if vm.savingMemberId == member.id { ProgressView().frame(maxWidth: .infinity) }
                            else { Text("回答を保存").frame(maxWidth: .infinity) }
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(vm.savingMemberId != nil)
                    }
                }
            }
            .navigationTitle("出欠回答")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("閉じる") { dismiss() } } }
            .overlay { if vm.isLoading { ProgressView() } }
            .overlay(alignment: .bottom) { ToastView(message: $vm.message) }
            .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
                Button("OK") { vm.errorMessage = nil }
            } message: { Text(vm.errorMessage ?? "") }
            .task { await vm.load() }
        }
    }

    private func statusIcon(_ status: AttendanceStatus) -> String {
        switch status {
        case .present: "checkmark.circle"
        case .late: "clock"
        case .earlyLeave: "figure.walk.departure"
        case .absent: "xmark.circle"
        case .undecided: "questionmark.circle"
        }
    }
}
