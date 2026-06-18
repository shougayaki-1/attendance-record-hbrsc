import SwiftUI
import Combine

struct ReadStatusPerson: Identifiable, Hashable {
    let id: UUID
    let name: String
    let detail: String?
    let readAt: String?
}

@MainActor
private final class ReadStatusViewModel: ObservableObject {
    enum Kind { case event(UUID), announcement(UUID) }
    let kind: Kind
    @Published var people: [ReadStatusPerson] = []
    @Published var showRead = false
    @Published var isLoading = false
    @Published var errorMessage: String?

    init(kind: Kind) { self.kind = kind }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            switch kind {
            case .event(let id):
                struct Row: Decodable { let memberId: UUID; let name: String; let readAt: String? }
                struct Response: Decodable { let members: [Row] }
                let response: Response = try await APIClient.send("/api/events/\(id)/read", method: "GET", body: Optional<EmptyAPIRequest>.none)
                people = response.members.map { ReadStatusPerson(id: $0.memberId, name: $0.name, detail: nil, readAt: $0.readAt) }
            case .announcement(let id):
                struct Row: Decodable { let userId: UUID; let name: String?; let email: String?; let readAt: String? }
                struct Response: Decodable { let users: [Row] }
                let response: Response = try await APIClient.send("/api/announcements/\(id)/read", method: "GET", body: Optional<EmptyAPIRequest>.none)
                people = response.users.map { ReadStatusPerson(id: $0.userId, name: $0.name ?? $0.email ?? "名前未設定", detail: $0.email, readAt: $0.readAt) }
            }
        } catch { errorMessage = error.localizedDescription }
    }
}

struct ReadStatusSheet: View {
    @StateObject private var vm: ReadStatusViewModel
    @Environment(\.dismiss) private var dismiss

    init(eventId: UUID) { _vm = StateObject(wrappedValue: ReadStatusViewModel(kind: .event(eventId))) }
    init(announcementId: UUID) { _vm = StateObject(wrappedValue: ReadStatusViewModel(kind: .announcement(announcementId))) }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Picker("状態", selection: $vm.showRead) {
                        Text("未読 \(vm.people.filter { $0.readAt == nil }.count)").tag(false)
                        Text("既読 \(vm.people.filter { $0.readAt != nil }.count)").tag(true)
                    }.pickerStyle(.segmented)
                }
                ForEach(vm.people.filter { ($0.readAt != nil) == vm.showRead }) { person in
                    HStack {
                        VStack(alignment: .leading) {
                            Text(person.name)
                            if let detail = person.detail { Text(detail).font(.caption).foregroundStyle(.secondary) }
                        }
                        Spacer()
                        if let readAt = person.readAt {
                            VStack(alignment: .trailing) {
                                Label("既読", systemImage: "checkmark.circle.fill").foregroundStyle(.green)
                                Text(readAt).font(.caption2).foregroundStyle(.secondary)
                            }
                        } else {
                            Text("未読").foregroundStyle(.secondary)
                        }
                    }
                }
            }
            .navigationTitle("閲覧状況")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("閉じる") { dismiss() } } }
            .overlay { if vm.isLoading { ProgressView() } }
            .refreshable { await vm.load() }
            .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
                Button("OK") { vm.errorMessage = nil }
            } message: { Text(vm.errorMessage ?? "") }
            .task { await vm.load() }
        }
    }
}
