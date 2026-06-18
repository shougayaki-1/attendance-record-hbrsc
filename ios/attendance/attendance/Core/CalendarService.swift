import Foundation
import EventKit

/// 端末ローカルカレンダーへのイベント追加（EventKit）。
/// Info.plist に NSCalendarsWriteOnlyAccessUsageDescription（iOS 17+）を設定すること。
enum CalendarService {
    enum CalendarError: LocalizedError {
        case accessDenied
        var errorDescription: String? {
            switch self {
            case .accessDenied: "カレンダーへのアクセスが許可されていません"
            }
        }
    }

    /// イベントを端末カレンダーに追加する。
    static func add(_ event: Event) async throws {
        let store = EKEventStore()

        let granted: Bool
        if #available(iOS 17.0, *) {
            granted = try await store.requestWriteOnlyAccessToEvents()
        } else {
            granted = try await store.requestAccess(to: .event)
        }
        guard granted else { throw CalendarError.accessDenied }

        let ekEvent = EKEvent(eventStore: store)
        ekEvent.title = event.title
        ekEvent.startDate = event.startAt
        ekEvent.endDate = event.endAt ?? event.startAt.addingTimeInterval(60 * 60) // 既定1時間
        ekEvent.location = event.location
        ekEvent.notes = event.description
        ekEvent.calendar = store.defaultCalendarForNewEvents

        try store.save(ekEvent, span: .thisEvent)
    }
}
