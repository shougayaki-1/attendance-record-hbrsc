import { createClient } from "@/utils/supabase/server";
import { MembersGroupsClient } from "./members-groups-client";
import { DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { Role, hasRole } from "@/lib/permissions"; // hasRoleを追加
import { redirect } from "next/navigation"; // redirectを追加

export default async function MembersPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).single();
    if (!team) redirect("/");

    // ★追加: 権限チェック (Admin以上が必要)
    // まず自分のロールを確認
    let myRole: Role = 'general';
    if (team.owner_id === user.id) {
        myRole = 'owner';
    } else {
        const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", user.id).single();
        if (admin) myRole = admin.role as Role;
    }

    if (!hasRole(myRole, 'admin')) {
        redirect(`/teams/${teamId}/dashboard`);
    }

    // データ取得
    const [groupsRes, membersRaw, adminsRes, familiesRes] = await Promise.all([
        supabase.from("groups").select("*").eq("team_id", teamId).order("name"),
        supabase.from("members").select("*, group_members(group_id)").eq("team_id", teamId).order("graduation_year", { ascending: true }).order("name"),
        supabase.from("team_admins").select("user_id, role, profiles(name, email)").eq("team_id", teamId),
        supabase.from("members").select("family_users!inner(user_id, profiles(name, email))").eq("team_id", teamId)
    ]);

    const members = (membersRaw.data || []).map((m: any) => ({ ...m, group_ids: m.group_members.map((gm: any) => gm.group_id) }));
    const userMap = new Map<string, any>();

    if (team?.owner_id) {
        const { data: op } = await supabase.from("profiles").select("name, email").eq("id", team.owner_id).single();
        userMap.set(team.owner_id, { id: team.owner_id, name: op?.name || "Owner", email: op?.email, role: "owner" as Role, is_parent: false });
    }

    adminsRes.data?.forEach((a: any) => { if (!userMap.has(a.user_id)) userMap.set(a.user_id, { id: a.user_id, name: a.profiles?.name || "Staff", email: a.profiles?.email, role: a.role as Role, is_parent: false }); });
    familiesRes.data?.forEach((f: any) => {
        (Array.isArray(f.family_users) ? f.family_users : [f.family_users]).forEach((u: any) => {
            if (userMap.has(u.user_id)) userMap.get(u.user_id).is_parent = true;
            else userMap.set(u.user_id, { id: u.user_id, name: u.profiles?.name || "Parent", email: u.profiles?.email, role: "general" as Role, is_parent: true });
        });
    });

    return (
        <MembersGroupsClient
            teamId={teamId}
            initialGroups={groupsRes.data || []}
            initialMembers={members}
            initialTeamUsers={Array.from(userMap.values())}
            gradeConfig={team?.grade_config || DEFAULT_GRADE_CONFIG}
            teamCategory={team?.category || "general"}
            fMonth={team?.fiscal_year_start_month || 4}
            fDay={team?.fiscal_year_start_day || 1}
        />
    );
}