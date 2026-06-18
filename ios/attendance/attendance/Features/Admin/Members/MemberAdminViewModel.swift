import SwiftUI
import Combine
import Supabase

/// メンバー/グループ管理のデータ層。
/// 単純 CRUD は RLS(manage_members/manage_groups) 下で直叩き、
/// 横断ロジックを伴う追加/更新/削除は admin_* RPC（SECURITY DEFINER）を呼ぶ。
@MainActor
final class MemberAdminViewModel: ObservableObject {
    let team: ManageableTeam

    @Published var activeMembers: [Member] = []
    @Published var archivedMembers: [Member] = []
    @Published var groups: [GroupFull] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var toast: String?

    init(team: ManageableTeam) { self.team = team }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let members: [Member] = try await supabase
                .from("members")
                .select()
                .eq("team_id", value: team.id)
                .order("graduation_year", ascending: true)
                .order("name", ascending: true)
                .execute().value
            activeMembers = members.filter { $0.status == "active" }
            archivedMembers = members.filter { $0.status == "archived" }

            groups = try await supabase
                .from("groups")
                .select("id,team_id,name,parent_group_id,target_grad_offsets")
                .eq("team_id", value: team.id)
                .order("name", ascending: true)
                .execute().value
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// メンバーが現在所属しているグループ ID（フォームの初期選択用）。
    func currentGroupIds(for memberId: UUID) async -> Set<UUID> {
        struct Row: Decodable { let group_id: UUID }
        do {
            let rows: [Row] = try await supabase
                .from("group_members").select("group_id")
                .eq("member_id", value: memberId)
                .execute().value
            return Set(rows.map(\.group_id))
        } catch { return [] }
    }

    // MARK: - 直叩き（単純 update。RLS manage_members で owner/admin のみ通る）

    func setArchived(_ member: Member, archived: Bool) async {
        do {
            try await supabase.from("members")
                .update(["status": archived ? "archived" : "active"])
                .eq("id", value: member.id)
                .execute()
            toast = archived ? AppMessages.archived : AppMessages.restored
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func bulkArchive(_ ids: [UUID], archived: Bool) async {
        guard !ids.isEmpty else { return }
        do {
            try await supabase.from("members")
                .update(["status": archived ? "archived" : "active"])
                .in("id", values: ids)
                .eq("team_id", value: team.id)
                .execute()
            toast = archived ? AppMessages.archived : AppMessages.restored
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    // MARK: - RPC（横断ロジック）

    func deleteMember(_ member: Member) async {
        struct P: Encodable { let p_member_id: UUID; let p_team_id: UUID }
        do {
            let _: AdminRPCResult = try await supabase
                .rpc("admin_delete_member", params: P(p_member_id: member.id, p_team_id: team.id))
                .execute().value
            toast = AppMessages.deleted
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func syncAllGroups() async {
        struct P: Encodable { let p_team_id: UUID }
        do {
            let _: AdminRPCResult = try await supabase
                .rpc("admin_sync_all_team_members_groups", params: P(p_team_id: team.id))
                .execute().value
            toast = AppMessages.synced
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func createInvite(for member: Member) async {
        struct P: Encodable { let p_team_id: UUID; let p_member_ids: [UUID]; let p_role: String }
        do {
            let _: AdminRPCResult = try await supabase
                .rpc("admin_create_member_invite", params: P(
                    p_team_id: team.id,
                    p_member_ids: [member.id],
                    p_role: member.role ?? "general"
                ))
                .execute().value
            toast = "招待コードを発行しました"
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// 現在読み込まれているメンバーと所属グループを UTF-8 CSV に書き出す。
    func exportCSV() async -> URL? {
        struct Membership: Decodable { let member_id: UUID; let group_id: UUID }
        let allMembers = activeMembers + archivedMembers
        do {
            let rows: [Membership] = allMembers.isEmpty ? [] : try await supabase
                .from("group_members")
                .select("member_id,group_id")
                .in("member_id", values: allMembers.map(\.id))
                .execute().value
            let groupNames = Dictionary(uniqueKeysWithValues: groups.map { ($0.id, $0.name) })
            let membershipByMember = Dictionary(grouping: rows, by: \.member_id)
            func escaped(_ value: String) -> String {
                "\"\(value.replacingOccurrences(of: "\"", with: "\"\""))\""
            }
            var lines = ["command,id,name,email,role,graduation_year,status,groups,claim_code"]
            for member in allMembers {
                let names = (membershipByMember[member.id] ?? [])
                    .compactMap { groupNames[$0.group_id] }.sorted().joined(separator: " / ")
                lines.append([
                    "update", member.id.uuidString.lowercased(), member.name, member.email ?? "", member.role ?? "general",
                    member.graduationYear.map(String.init) ?? "", member.status,
                    names, member.claimCode ?? ""
                ].map(escaped).joined(separator: ","))
            }
            let safeName = team.name.replacingOccurrences(of: "/", with: "-")
            let url = FileManager.default.temporaryDirectory
                .appendingPathComponent("\(safeName)-members.csv")
            try ("\u{feff}" + lines.joined(separator: "\r\n"))
                .data(using: .utf8)?.write(to: url, options: .atomic)
            return url
        } catch {
            errorMessage = error.localizedDescription
            return nil
        }
    }

    // MARK: - グループ CRUD（直叩き。manage_groups で team_admin が通る）

    func saveGroup(id: UUID?, name: String, parentId: UUID?, offsets: [Int]) async {
        struct P: Encodable {
            let team_id: UUID
            let name: String
            let parent_group_id: UUID?
            let target_grad_offsets: [Int]
        }
        let payload = P(team_id: team.id, name: name, parent_group_id: parentId, target_grad_offsets: offsets)
        do {
            if let id {
                try await supabase.from("groups").update(payload).eq("id", value: id).execute()
            } else {
                try await supabase.from("groups").insert(payload).execute()
            }
            toast = id == nil ? AppMessages.created : AppMessages.updated
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func deleteGroup(_ group: GroupFull) async {
        do {
            try await supabase.from("groups").delete().eq("id", value: group.id).execute()
            toast = AppMessages.deleted
            await load()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
