import { createClient } from "@/utils/supabase/server";
// import { ChartsClient } from "./charts-client"; // ★削除
import { redirect } from "next/navigation";
import { Role, hasRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";
import { EventForStats } from "@/types/app";
import dynamic from "next/dynamic"; // ★追加
import { Loader2 } from "lucide-react"; // ★追加

// ★追加: 重いチャートコンポーネントを動的インポート (SSRなし)
const ChartsClient = dynamic(
    () => import("./charts-client").then(mod => mod.ChartsClient),
    {
        loading: () => <div className="flex h-[500px] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-slate-300" /></div>,
        ssr: false
    }
);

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

    let role: Role = ROLES.GENERAL;
    if (team.owner_id === user.id) {
        role = ROLES.OWNER;
    } else {
        const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", user.id).single();
        if (admin) role = admin.role as Role;
    }

    if (!hasRole(role, 'manager')) {
        redirect(`/teams/${teamId}/dashboard`);
    }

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
        .select("*")
        .eq("team_id", teamId)
        .order("graduation_year", { ascending: false });

    const formattedEvents: EventForStats[] = (events || []).map((e) => ({
        id: e.id,
        title: e.title,
        start_at: e.start_at,
        event_type: e.event_type,
        attendances: e.attendances || []
    }));

    return (
        <ChartsClient
            category={team.category || "general"}
            events={formattedEvents}
            members={members || []}
        />
    );
}