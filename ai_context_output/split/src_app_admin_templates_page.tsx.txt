import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { TemplatesClient } from "./templates-client";
import { ShieldPlus } from "lucide-react";

export default async function ManageTemplatesPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. 管理権限のあるチームを取得
    // ★修正: base_graduation_age を追加
    const { data: adminTeams } = await supabase
        .from("team_admins")
        .select("team_id, teams(id, name, event_type_config, default_event_template_id, grade_config, fiscal_year_start_month, logo_url, base_graduation_age)")
        .eq("user_id", user.id);

    if (!adminTeams || adminTeams.length === 0) {
        return (
            <div className="p-8 text-center text-gray-500">
                管理権限を持つチームがありません。
            </div>
        );
    }

    // 配列を整形
    const myTeams = adminTeams.map((t: any) => t.teams);
    const selectedTeamId = (await searchParams).teamId as string;

    // 2. テンプレート取得
    let eventTemplates: any[] = [];
    let locationTemplates: any[] = [];
    let descTemplates: any[] = [];

    if (selectedTeamId) {
        const isMyTeam = myTeams.some((t: any) => t.id === selectedTeamId);
        if (isMyTeam) {
            // 並列取得
            const [et, lt, dt] = await Promise.all([
                supabase.from("event_templates").select("*").eq("team_id", selectedTeamId).order("created_at", { ascending: false }),
                supabase.from("location_templates").select("*").eq("team_id", selectedTeamId).order("created_at", { ascending: false }),
                supabase.from("description_templates").select("*").eq("team_id", selectedTeamId).order("created_at", { ascending: false }),
            ]);

            eventTemplates = et.data || [];
            locationTemplates = lt.data || [];
            descTemplates = dt.data || [];
        }
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex items-center gap-3 border-b pb-4">
                <div className="p-2 bg-purple-100 text-purple-700 rounded-lg">
                    <ShieldPlus className="h-6 w-6" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Manage Templates</h1>
                    <p className="text-gray-500 text-sm">
                        よく使うイベント設定のひな形管理
                    </p>
                </div>
            </div>

            <TemplatesClient
                teams={myTeams}
                eventTemplates={eventTemplates}
                locationTemplates={locationTemplates}
                descTemplates={descTemplates}
            />
        </div>
    );
}