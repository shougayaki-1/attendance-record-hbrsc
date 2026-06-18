import Foundation
import Supabase

extension Notification.Name {
    static let eventsDidChange = Notification.Name("eventsDidChange")
    static let attendancesDidChange = Notification.Name("attendancesDidChange")
    static let announcementsDidChange = Notification.Name("announcementsDidChange")
    static let appDataShouldRefresh = Notification.Name("appDataShouldRefresh")
}

/// アプリで必要なテーブルだけを1チャンネルで購読し、画面を疎結合に再読込する。
@MainActor
final class RealtimeCoordinator {
    static let shared = RealtimeCoordinator()
    private var channel: RealtimeChannelV2?
    private var tasks: [Task<Void, Never>] = []

    func start() async {
        guard channel == nil else { return }
        let channel = supabase.realtimeV2.channel("ios-app-updates")
        let eventChanges = channel.postgresChange(AnyAction.self, schema: "public", table: "events")
        let attendanceChanges = channel.postgresChange(AnyAction.self, schema: "public", table: "attendances")
        let announcementChanges = channel.postgresChange(AnyAction.self, schema: "public", table: "announcements")
        self.channel = channel
        do {
            try await channel.subscribeWithError()
        } catch {
            self.channel = nil
            return
        }

        tasks = [
            listen(eventChanges, notification: .eventsDidChange),
            listen(attendanceChanges, notification: .attendancesDidChange),
            listen(announcementChanges, notification: .announcementsDidChange),
        ]
    }

    func stop() async {
        tasks.forEach { $0.cancel() }
        tasks.removeAll()
        if let channel { await supabase.realtimeV2.removeChannel(channel) }
        channel = nil
    }

    private func listen(_ stream: AsyncStream<AnyAction>, notification: Notification.Name) -> Task<Void, Never> {
        Task { @MainActor in
            for await _ in stream {
                guard !Task.isCancelled else { break }
                NotificationCenter.default.post(name: notification, object: nil)
            }
        }
    }
}
