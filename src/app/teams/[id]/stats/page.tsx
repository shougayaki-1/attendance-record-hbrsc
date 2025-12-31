import { createClient } from "@/utils/supabase/server";
import { ChartsClient } from "./charts-client";
import { redirect } from "next/navigation"; // ★追加
import { Role, hasRole } from "@/lib/permissions"; // ★追加

export default async function TeamStatsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: team } = await supabase
        .from("teams")
        .select("id, name, category, owner_id")
        .eq("id", teamId)
        .single();

    if (!team) redirect("/");

    // ★追加: 権限チェック (Manager以上のみ)
    let role: Role = 'general';
    if (team.owner_id === user.id) {
        role = 'owner';
    } else {
        const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", user.id).single();
        if (admin) role = admin.role as Role;
    }

    if (!hasRole(role, 'manager')) {
        redirect(`/teams/${teamId}/dashboard`);
    }

    // 過去6ヶ月のデータ
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const { data: events } = await supabase
        .from("events")
        .select("id, title, start_at, event_type, attendances(status, member_id)")
        .eq("team_id", teamId)
        .gte("start_at", sixMonthsAgo.toISOString())
        .order("start_at", { ascending: true });

    const { data: members } = await supabase
        .from("members")
        .select("id, name, graduation_year")
        .eq("team_id", teamId)
        .order("graduation_year", { ascending: false });

    return (
        <ChartsClient
            category={team.category || "general"}
            events={events || []}
            members={members || []}
        />
    );
}