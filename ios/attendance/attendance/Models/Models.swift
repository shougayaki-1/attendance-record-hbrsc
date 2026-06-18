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

    enum CodingKeys: String, CodingKey {
        case id, name, category
        case logoUrl = "logo_url"
    }
}

struct Member: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let familyId: UUID?
    let name: String
    let graduationYear: Int?
    let status: String

    enum CodingKeys: String, CodingKey {
        case id, name, status
        case teamId = "team_id"
        case familyId = "family_id"
        case graduationYear = "graduation_year"
    }
}

struct Event: Codable, Identifiable, Hashable {
    let id: UUID
    let teamId: UUID
    let title: String
    let startAt: Date
    let endAt: Date?
    let location: String?
    let locationUrl: String?
    let description: String?
    let eventType: String?
    let targetGradYears: [Int]?
    let targetGroupIds: [UUID]?

    enum CodingKeys: String, CodingKey {
        case id, title, location, description
        case teamId = "team_id"
        case startAt = "start_at"
        case endAt = "end_at"
        case locationUrl = "location_url"
        case eventType = "event_type"
        case targetGradYears = "target_grad_years"
        case targetGroupIds = "target_group_ids"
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

struct Profile: Codable, Identifiable, Hashable {
    let id: UUID
    let name: String?
    let email: String?
    let calendarToken: UUID?

    enum CodingKeys: String, CodingKey {
        case id, name, email
        case calendarToken = "calendar_token"
    }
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
