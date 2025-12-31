import { createClient } from "@/utils/supabase/server";
import { EventsClient } from "@/app/events/events-client";

export default async function TeamSchedulePage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();

    // 日付範囲 (前後数ヶ月分を取得)
    const today = new Date();
    const startRange = new Date(today.getFullYear(), today.getMonth() - 2, 1).toISOString();
    const endRange = new Date(today.getFullYear(), today.getMonth() + 6, 1).toISOString();

    const { data: events } = await supabase
        .from("events")
        .select("*, teams(name, logo_url), attendances(status)")
        .eq("team_id", teamId)
        .gte("start_at", startRange)
        .lte("start_at", endRange)
        .order("start_at", { ascending: true });

    return (
        <EventsClient 
            events={events || []} 
            teams={[]} // チームコンテキスト内なので空でOK
            isTeamContext={true} // ★チーム選択を隠す
        />
    );
}