import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { InformationClient } from "./information-client";

export default async function InformationListPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: adminTeams } = await supabase.from("team_admins").select("team_id, teams(id, name)").eq("user_id", user.id);
    const { data: familyMembers } = await supabase.from("members").select("team_id, teams(id, name), family_users!inner(user_id)").eq("family_users.user_id", user.id);

    const teamsMap = new Map();
    adminTeams?.forEach((t: any) => teamsMap.set(t.teams.id, t.teams));
    familyMembers?.forEach((m: any) => teamsMap.set(m.teams.id, m.teams));

    const myTeams = Array.from(teamsMap.values());
    const teamIds = Array.from(teamsMap.keys());

    let announcements: any[] = [];
    if (teamIds.length > 0) {
        const { data } = await supabase
            .from("announcements")
            .select("*, teams(name, logo_url), announcement_reads(user_id)")
            .in("team_id", teamIds)
            .order("created_at", { ascending: false });
        announcements = data || [];
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6 pb-20">
            <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
                <h1 className="text-2xl font-poppins font-extrabold text-slate-800">Inbox</h1>
                <p className="text-slate-500 text-sm mt-1">チームからのお知らせ一覧</p>
            </div>

            <InformationClient
                announcements={announcements}
                teams={myTeams}
                currentUserId={user.id}
            />
        </div>
    );
}