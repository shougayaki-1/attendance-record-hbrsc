import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { TeamNav } from "@/components/team-nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Role } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

export default async function TeamLayout({
    children,
    params
}: {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: team } = await supabase
        .from("teams")
        .select("*")
        .eq("id", id)
        .single();

    if (!team) notFound();

    // 権限チェック
    let role: Role = ROLES.GENERAL;
    if (team.owner_id === user.id) {
        role = ROLES.OWNER;
    } else {
        const { data: admin } = await supabase
            .from("team_admins")
            .select("role")
            .eq("team_id", id)
            .eq("user_id", user.id)
            .single();
        if (admin) role = admin.role as Role;
    }

    return (
        <div className="flex flex-col min-h-screen w-full overflow-x-hidden">
            {/* ヘッダー部分 */}
            <div className="bg-white border-b border-slate-100 w-full">
                {/* チーム情報エリア: ここにパディングを適用 */}
                <div className="pt-4 px-4 md:pt-6 md:px-8 pb-0 max-w-full">
                    <div className="flex items-center gap-3 md:gap-4 mb-4 md:mb-6">
                        <Avatar className="h-12 w-12 md:h-16 md:w-16 border-2 border-slate-100 shadow-sm flex-shrink-0">
                            <AvatarImage src={team.logo_url || ""} className="object-cover" />
                            <AvatarFallback className="bg-primary/5 text-primary text-lg md:text-xl font-bold">
                                {team.name[0]}
                            </AvatarFallback>
                        </Avatar>

                        {/* min-w-0 が truncate を効かせるために重要 */}
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-0.5 md:mb-1">
                                <h1 className="text-lg md:text-2xl font-extrabold text-slate-800 truncate leading-tight">
                                    {team.name}
                                </h1>
                                {team.category === 'school' && (
                                    <Badge variant="secondary" className="text-[10px] flex-shrink-0">学校・部活</Badge>
                                )}
                            </div>
                            <p className="text-[10px] md:text-xs text-slate-400 font-medium truncate">
                                Team ID: {team.id}
                            </p>
                        </div>
                    </div>
                </div>

                {/* ナビゲーションタブ: パディングなしで配置（内部で制御） */}
                <TeamNav teamId={id} role={role} />
            </div>

            {/* コンテンツ部分 */}
            <div className="flex-1 p-3 md:p-8 bg-[#F8F9FA] w-full max-w-full overflow-x-hidden">
                {children}
            </div>
        </div>
    );
}