import { createClient } from "@/utils/supabase/server";
import { SettingsClient } from "./settings-client";

export default async function TeamSettingsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();

    // チーム情報
    const { data: team } = await supabase
        .from("teams")
        .select("*")
        .eq("id", teamId)
        .single();

    // 各種テンプレート
    const [et, lt, dt, at] = await Promise.all([
        supabase.from("event_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabase.from("location_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabase.from("description_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        // ★追加: お知らせテンプレートの取得
        supabase.from("announcement_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
    ]);

    return (
        <SettingsClient
            team={team}
            eventTemplates={et.data || []}
            locationTemplates={lt.data || []}
            descTemplates={dt.data || []}
            // ★追加: データ渡し
            announcementTemplates={at.data || []}
        />
    );
}