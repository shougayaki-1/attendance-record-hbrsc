import Foundation
import Supabase

/// 管理操作（イベント/お知らせ作成）が可能なチーム。
struct ManageableTeam: Identifiable, Hashable {
    let id: UUID
    let name: String
    let role: String
    let category: String?
    /// イベント種別の選択肢（teams.event_type_config）。未設定なら既定値を使う。
    var eventTypeConfig: [String]?

    /// イベント作成フォームで使う種別の選択肢（設定が空なら既定）。
    var eventTypes: [String] {
        let configured = (eventTypeConfig ?? []).filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
        return configured.isEmpty ? ["練習", "試合", "イベント", "その他"] : configured
    }
}

/// 作成/編集が許可されるロール（RLS の manage_events / manage_announcements と一致）。
private let manageRoles: Set<String> = ["owner", "admin", "manager"]

/// メンバー/権限管理が許可されるロール（RLS の manage_members / manage_admins と一致）。
private let memberAdminRoles: Set<String> = ["owner", "admin"]

extension ManageableTeam {
    /// メンバー管理（追加/編集/削除/権限変更）が可能か。manager は不可。
    var canManageMembers: Bool { memberAdminRoles.contains(role) }
}

enum AdminAccess {
    /// 自分のチームのうち、管理ロールを持つものだけを返す。
    /// ロール判定は RLS と同じ RPC get_user_role_in_team を使う。
    static func loadManageableTeams() async throws -> [ManageableTeam] {
        let teams: [Team] = try await supabase
            .from("teams")
            .select("id,name,category,logo_url,event_type_config")
            .order("name", ascending: true)
            .execute()
            .value

        var result: [ManageableTeam] = []
        for team in teams {
            let role: String = try await supabase
                .rpc("get_user_role_in_team", params: ["_team_id": team.id])
                .execute()
                .value
            if manageRoles.contains(role) {
                result.append(ManageableTeam(
                    id: team.id, name: team.name, role: role,
                    category: team.category, eventTypeConfig: team.eventTypeConfig
                ))
            }
        }
        return result
    }
}
