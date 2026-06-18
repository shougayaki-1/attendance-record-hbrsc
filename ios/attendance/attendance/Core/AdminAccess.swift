import Foundation
import Supabase

/// 管理操作（イベント/お知らせ作成）が可能なチーム。
struct ManageableTeam: Identifiable, Hashable {
    let id: UUID
    let name: String
    let role: String
}

/// 作成/編集が許可されるロール（RLS の manage_events / manage_announcements と一致）。
private let manageRoles: Set<String> = ["owner", "admin", "manager"]

enum AdminAccess {
    /// 自分のチームのうち、管理ロールを持つものだけを返す。
    /// ロール判定は RLS と同じ RPC get_user_role_in_team を使う。
    static func loadManageableTeams() async throws -> [ManageableTeam] {
        let teams: [Team] = try await supabase
            .from("teams")
            .select("id,name,category,logo_url")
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
                result.append(ManageableTeam(id: team.id, name: team.name, role: role))
            }
        }
        return result
    }
}
