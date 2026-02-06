import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { SettingsClient } from "./settings-client";
import { Role, hasRole } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { safeParseTeam } from "@/lib/type-guards";
import { Database } from "@/types/supabase";
import { env } from "@/env";

// Admin Client Helper
function createAdminClient() {
    return createSupabaseClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

export default async function TeamSettingsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // データ取得はAdmin権限で行い、RLSによる誤判定を防ぐ
    const supabaseAdmin = createAdminClient();

    const [teamRes, et, lt, dt, at, adminsRes] = await Promise.all([
        supabaseAdmin.from("teams").select("*").eq("id", teamId).single(),
        supabaseAdmin.from("event_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabaseAdmin.from("location_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabaseAdmin.from("description_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabaseAdmin.from("announcement_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
        supabaseAdmin.from("team_admins").select("user_id, role, profiles(name)").eq("team_id", teamId)
    ]);

    const team = safeParseTeam(teamRes.data);

    if (!team) redirect("/");

    // 権限判定ロジック
    let userRole: Role = 'general';
    if (team.owner_id === user.id) {
        userRole = 'owner';
    } else {
        const myRole = adminsRes.data?.find(a => a.user_id === user.id);
        if (myRole) {
            userRole = myRole.role as Role;
        }
    }

    // Admin以上でなければダッシュボードへリダイレクト
    if (!hasRole(userRole, 'admin')) {
        redirect(`/teams/${teamId}/dashboard`);
    }

    const staffCandidates = adminsRes.data
        ?.filter(a => a.user_id !== user.id)
        .map(a => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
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