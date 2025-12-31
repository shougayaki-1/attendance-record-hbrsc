import { createClient } from "@/utils/supabase/server";
import { ChartsClient } from "./charts-client";

export default async function TeamStatsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();

    const { data: team } = await supabase
        .from("teams")
        .select("id, name, category")
        .eq("id", teamId)
        .single();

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
            category={team?.category || "general"}
            events={events || []}
            members={members || []}
        />
    );
}