import { createClient } from "@/utils/supabase/server";
import { SettingsClient } from "./settings-client";
import { Role, hasRole } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { Team } from "@/types/app"; // ★追加: 型をインポート

export default async function TeamSettingsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const [teamRes, et, lt, dt, at, adminsRes] = await Promise.all([
        supabase.from("teams").select("*").eq("id", teamId).single(),
        supabase.from("event_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabase.from("location_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabase.from("description_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabase.from("announcement_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabase.from("team_admins").select("user_id, role, profiles(name)").eq("team_id", teamId)
    ]);

    // ★修正: 取得したデータを拡張型(Team)としてキャストする
    // (まだSupabaseの型定義ファイル自体は更新されていないため、unknownを経由してキャストします)
    const team = teamRes.data as unknown as Team;

    if (!team) redirect("/");

    let userRole: Role = 'general';
    if (team.owner_id === user.id) userRole = 'owner';
    else {
        const myRole = adminsRes.data?.find(a => a.user_id === user.id);
        if (myRole) userRole = myRole.role as Role;
    }

    if (!hasRole(userRole, 'admin')) {
        redirect(`/teams/${teamId}/dashboard`);
    }

    const staffCandidates = adminsRes.data
        ?.filter(a => a.user_id !== user.id)
        .map(a => {
            const profileData: any = a.profiles;
            const profile = Array.isArray(profileData) ? profileData[0] : profileData;
            return {
                id: a.user_id,
                name: profile?.name || "名前なし"
            };
        }) || [];

    return (
        <div className="text-left">
            <SettingsClient
                team={team}
                eventTemplates={et.data || []}
                locationTemplates={lt.data || []}
                descTemplates={dt.data || []}
                announcementTemplates={at.data || []}
                userRole={userRole}
                staffCandidates={staffCandidates}
            />
        </div>
    );
}