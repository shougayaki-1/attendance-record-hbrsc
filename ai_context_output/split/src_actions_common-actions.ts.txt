"use server";

import { createClient } from "@/utils/supabase/server";

export async function fetchTeamResources(teamIds: string[]) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    if (teamIds.length === 0) {
        return {
            eventTemplates: [],
            locationTemplates: [],
            descTemplates: [],
            announcementTemplates: [],
            groups: [],
        };
    }

    // 複数のクエリを並列実行して高速化
    const [et, lt, dt, at, gr] = await Promise.all([
        supabase.from("event_templates").select("*").in("team_id", teamIds).order("created_at", { ascending: false }),
        supabase.from("location_templates").select("*").in("team_id", teamIds).order("created_at", { ascending: false }),
        supabase.from("description_templates").select("*").in("team_id", teamIds).order("created_at", { ascending: false }),
        supabase.from("announcement_templates").select("*").in("team_id", teamIds).order("created_at", { ascending: false }),
        supabase.from("groups").select("*").in("team_id", teamIds).order("name"),
    ]);

    return {
        eventTemplates: et.data || [],
        locationTemplates: lt.data || [],
        descTemplates: dt.data || [],
        announcementTemplates: at.data || [],
        groups: gr.data || [],
    };
}