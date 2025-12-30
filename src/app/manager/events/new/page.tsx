import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { CreateEventForm } from "./create-event-form";

export default async function CreateEventPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. 管理権限のあるチームを取得
    // ★重要: default_event_template_id を必ず含める！
    const { data: adminTeams } = await supabase
        .from("team_admins")
        .select("team_id, teams(id, name, category, event_type_config, default_event_template_id)")
        .eq("user_id", user.id);

    if (!adminTeams || adminTeams.length === 0) {
        return (
            <div className="p-8 text-center text-gray-500">
                イベントを作成できるチームがありません。
            </div>
        );
    }

    // 配列を整形
    const myTeams = adminTeams.map((t: any) => t.teams);
    const teamIds = myTeams.map((t: any) => t.id);

    // 2. 関連する全テンプレートを取得
    const [eventTpls, locTpls, descTpls] = await Promise.all([
        supabase.from("event_templates").select("*").in("team_id", teamIds),
        supabase.from("location_templates").select("*").in("team_id", teamIds),
        supabase.from("description_templates").select("*").in("team_id", teamIds),
    ]);

    return (
        <div className="max-w-2xl mx-auto py-6">
            <CreateEventForm
                teams={myTeams}
                eventTemplates={eventTpls.data || []}
                locationTemplates={locTpls.data || []}
                descTemplates={descTpls.data || []}
            />
        </div>
    );
}