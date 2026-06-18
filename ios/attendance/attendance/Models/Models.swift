import Foundation

// MARK: - Enums（DB の public.attendance_status と一致）

enum AttendanceStatus: String, Codable, CaseIterable, Identifiable {
    case present
    case absent
    case late
    case earlyLeave = "early_leave"
    case undecided

    var id: String { rawValue }

    var label: String {
        switch self {
        case .present: "出席"
        case .absent: "欠席"
        case .late: "遅刻"
        case .earlyLeave: "早退"
        case .undecided: "未定"
        }
    }
}

// MARK: - Tables（src/types/supabase.ts に対応）

struct Team: Codable, Identifiable, Hashable {
    let id: UUID
    let name: String
    let category: String?
    let logoUrl: String?
    /// イベント種別の選択肢（teams.event_type_config）。限定 SELECT を壊さないよう Optional。
    let eventTypeConfig: [String]?

    enum CodingKeys: String, CodingKey {
        case id, name, category
        case logoUrl = "logo_url"
        case eventTypeConfig = "event_type_config"
    }
}

struct Member: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let familyId: UUID?
    let name: String
    let graduationYear: Int?
    let status: String
    // 管理画面で利用する追加フィールド（既存の限定 SELECT を壊さないよう全て Optional）
    let role: String?
    let email: String?
    let birthday: String?   // "YYYY-MM-DD"（date 型。デコード戦略に依存しないよう String 保持）
    let claimCode: String?

    enum CodingKeys: String, CodingKey {
        case id, name, status, role, email, birthday
        case teamId = "team_id"
        case familyId = "family_id"
        case graduationYear = "graduation_year"
        case claimCode = "claim_code"
    }
}

/// イベントの添付ファイル（events.attachments jsonb。Web の AttachmentFile と一致）。
struct Attachment: Codable, Identifiable, Hashable {
    let id: String
    let name: String
    let webViewLink: String?
    let webContentLink: String?
    let mimeType: String?
}

struct Event: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let title: String
    let startAt: Date
    let endAt: Date?
    let location: String?
    let locationUrl: String?
    let locationAddress: String?
    let locationLatitude: Double?
    let locationLongitude: Double?
    let description: String?
    let eventType: String?
    let targetGradYears: [Int]?
    let targetGroupIds: [UUID]?
    let attachments: [Attachment]?
    let responseDeadline: Date?
    let allowLateAnswer: Bool?

    enum CodingKeys: String, CodingKey {
        case id, title, location, description, attachments
        case teamId = "team_id"
        case startAt = "start_at"
        case endAt = "end_at"
        case locationUrl = "location_url"
        case locationAddress = "location_address"
        case locationLatitude = "location_latitude"
        case locationLongitude = "location_longitude"
        case eventType = "event_type"
        case targetGradYears = "target_grad_years"
        case targetGroupIds = "target_group_ids"
        case responseDeadline = "response_deadline"
        case allowLateAnswer = "allow_late_answer"
    }
}

struct Attendance: Codable, Identifiable, Hashable {
    let id: UUID
    let eventId: UUID
    let memberId: UUID
    var status: AttendanceStatus
    var note: String?
    let isVerified: Bool?
    let updatedAt: Date?

    enum CodingKeys: String, CodingKey {
        case id, status, note
        case eventId = "event_id"
        case memberId = "member_id"
        case isVerified = "is_verified"
        case updatedAt = "updated_at"
    }
}

struct Announcement: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let title: String
    let content: String
    let importance: String?
    let scheduledAt: Date?
    let createdAt: Date?

    enum CodingKeys: String, CodingKey {
        case id, title, content, importance
        case teamId = "team_id"
        case scheduledAt = "scheduled_at"
        case createdAt = "created_at"
    }
}

struct Family: Codable, Identifiable, Hashable {
    let id: UUID
    let name: String?
    let ownerId: UUID?
    let additionalEmails: [String]?

    enum CodingKeys: String, CodingKey {
        case id, name
        case ownerId = "owner_id"
        case additionalEmails = "additional_emails"
    }
}

/// チーム内のグループ（SwiftUI の Group と衝突しないよう TeamGroup と命名）。
struct TeamGroup: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let name: String

    enum CodingKeys: String, CodingKey {
        case id, name
        case teamId = "team_id"
    }
}

/// jsonb を返す RPC (claim_member_by_code / unlink_member) の共通デコード型。
struct RPCResult: Decodable {
    let success: Bool
    let message: String?
    let count: Int?
}

/// admin_add_member / admin_update_member など jsonb を返す管理 RPC の共通デコード型。
struct AdminRPCResult: Decodable {
    let success: Bool
    let message: String?
    let memberId: UUID?
    let count: Int?

    enum CodingKeys: String, CodingKey {
        case success, message, count
        case memberId = "member_id"
    }
}

/// グループ管理画面で扱う完全なグループ（親・学年オフセット込み）。
struct GroupFull: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let name: String
    let parentGroupId: UUID?
    let targetGradOffsets: [Int]?

    enum CodingKeys: String, CodingKey {
        case id, name
        case teamId = "team_id"
        case parentGroupId = "parent_group_id"
        case targetGradOffsets = "target_grad_offsets"
    }
}

/// メンバー招待（コード+PIN）。招待一覧画面で利用。
struct MemberInvitation: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let token: String
    let code: String?
    let pin: String
    let role: String?
    let email: String?
    let targetMemberIds: [UUID]
    let expiresAt: Date?
    let usedAt: Date?

    enum CodingKeys: String, CodingKey {
        case id, token, code, pin, role, email
        case teamId = "team_id"
        case targetMemberIds = "target_member_ids"
        case expiresAt = "expires_at"
        case usedAt = "used_at"
    }
}

// MARK: - テンプレート（設定で管理。イベント作成時に適用）

/// イベント雛形（event_templates）。適用するとフォームへ各値を流し込む。
struct EventTemplate: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let name: String
    let title: String
    let eventType: String?
    let startTime: String?       // "HH:mm:ss" or "HH:mm"
    let endTime: String?
    let location: String?
    let locationAddress: String?
    let locationLatitude: Double?
    let locationLongitude: Double?
    let description: String?
    let targetWeekday: Int?      // 0=日 ... 6=土

    enum CodingKeys: String, CodingKey {
        case id, name, title, location, description
        case locationAddress = "location_address"
        case locationLatitude = "location_latitude"
        case locationLongitude = "location_longitude"
        case teamId = "team_id"
        case eventType = "event_type"
        case startTime = "start_time"
        case endTime = "end_time"
        case targetWeekday = "target_weekday"
    }
}

/// 場所テンプレート（location_templates）。名前と地図URLをまとめて入力できる。
struct LocationTemplate: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let name: String
    let url: String?
    let address: String?
    let latitude: Double?
    let longitude: Double?

    enum CodingKeys: String, CodingKey {
        case id, name, url, address, latitude, longitude
        case teamId = "team_id"
    }
}

/// 詳細定型文（description_templates）。説明欄へ追記する。
struct DescriptionTemplate: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let title: String
    let content: String

    enum CodingKeys: String, CodingKey {
        case id, title, content
        case teamId = "team_id"
    }
}

/// お知らせ雛形（announcement_templates）。お知らせ作成時に適用する。
struct AnnouncementTemplate: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let title: String
    let content: String

    enum CodingKeys: String, CodingKey {
        case id, title, content
        case teamId = "team_id"
    }
}

struct Profile: Codable, Identifiable, Hashable {
    let id: UUID
    let name: String?
    let email: String?
    let avatarURL: String?
    let calendarToken: UUID?

    enum CodingKeys: String, CodingKey {
        case id, name, email
        case avatarURL = "avatar_url"
        case calendarToken = "calendar_token"
    }
}

// MARK: - RPC 戻り値（既読統計 get_event_read_stats / get_announcement_read_stats）

struct ReadStats: Codable, Hashable {
    let read: Int
    let unread: Int
    let total: Int

    var readRate: Double { total > 0 ? Double(read) / Double(total) : 0 }
    static let empty = ReadStats(read: 0, unread: 0, total: 0)
}

// MARK: - RPC 戻り値（get_attendance_summary）

struct AttendanceSummary: Codable, Hashable {
    let present: Int
    let absent: Int
    let late: Int
    let earlyLeave: Int
    let undecided: Int
    let responded: Int
    let total: Int

    enum CodingKeys: String, CodingKey {
        case present, absent, late, undecided, responded, total
        case earlyLeave = "early_leave"
    }

    var attendanceRate: Double {
        total > 0 ? Double(present) / Double(total) : 0
    }

    static let empty = AttendanceSummary(
        present: 0, absent: 0, late: 0, earlyLeave: 0, undecided: 0, responded: 0, total: 0
    )
}

// MARK: - RPC 戻り値（get_team_stats）

struct TeamStatsResponse: Codable, Hashable {
    let memberCount: Int
    let eventCount: Int
    let overallPresent: Int
    let overallTotal: Int
    let events: [TeamStatsEvent]
    let ranking: [TeamStatsRanking]
    let eventTypes: [TeamStatsEventType]

    enum CodingKeys: String, CodingKey {
        case events, ranking
        case memberCount = "member_count"
        case eventCount = "event_count"
        case overallPresent = "overall_present"
        case overallTotal = "overall_total"
        case eventTypes = "event_types"
    }

    var overallRate: Int {
        overallTotal > 0 ? Int((Double(overallPresent) / Double(overallTotal) * 100).rounded()) : 0
    }

    static let empty = TeamStatsResponse(
        memberCount: 0, eventCount: 0, overallPresent: 0, overallTotal: 0,
        events: [], ranking: [], eventTypes: []
    )
}

struct TeamStatsEvent: Codable, Identifiable, Hashable {
    let id: UUID
    let title: String
    let startAt: Date
    let eventType: String?
    let present: Int
    let total: Int
    let rate: Int

    enum CodingKeys: String, CodingKey {
        case id, title, present, total, rate
        case startAt = "start_at"
        case eventType = "event_type"
    }
}

struct TeamStatsRanking: Codable, Identifiable, Hashable {
    let memberId: UUID
    let name: String
    let presentCount: Int
    let totalEvents: Int
    let rate: Int

    var id: UUID { memberId }

    enum CodingKeys: String, CodingKey {
        case name, rate
        case memberId = "member_id"
        case presentCount = "present_count"
        case totalEvents = "total_events"
    }
}

struct TeamStatsEventType: Codable, Identifiable, Hashable {
    let name: String
    let count: Int
    var id: String { name }
}
