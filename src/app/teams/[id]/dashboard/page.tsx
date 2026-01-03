import { createClient } from "@/utils/supabase/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Role } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";
import { safeParseGradeConfig } from "@/lib/type-guards";
// ↓ パスを修正しました
import { TeamMemberList } from "@/app/_components/team-member-list";
import { TeamEventList } from "@/app/_components/team-event-list";
import { DashboardListSkeleton } from "@/components/skeletons";

export default async function TeamDashboardPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // チーム情報は軽量なのでここで取得（存在確認も兼ねる）
    const { data: team, error } = await supabase
        .from("teams")
        .select("id, name, logo_url, category, grade_config, fiscal_year_start_month, fiscal_year_start_day, owner_id, base_graduation_age")
        .eq("id", id)
        .single();

    if (error || !team) notFound();

    // 権限チェック
    const { data: admin } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", id)
        .eq("user_id", user?.id || "")
        .maybeSingle();

    let role: Role = ROLES.GENERAL;
    if (user && team.owner_id === user.id) {
        role = ROLES.OWNER;
    } else if (admin) {
        role = admin.role as Role;
    }

    const gradeConfig = safeParseGradeConfig(team.grade_config);
    const fMonth = team.fiscal_year_start_month ?? 4;
    const fDay = team.fiscal_year_start_day ?? 1;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-24 text-left">
            <Suspense fallback={<DashboardListSkeleton />}>
                <TeamMemberList
                    teamId={team.id}
                    teamCategory={team.category}
                    gradeConfig={gradeConfig}
                    fMonth={fMonth}
                    fDay={fDay}
                    userRole={role}
                />
            </Suspense>

            <Suspense fallback={<DashboardListSkeleton />}>
                <TeamEventList
                    teamId={team.id}
                    teamName={team.name}
                    logoUrl={team.logo_url}
                    userRole={role}
                />
            </Suspense>
        </div>
    );
}