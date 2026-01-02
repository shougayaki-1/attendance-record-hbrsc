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

    // 権限チェック (タブの表示制御に使用)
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
        <div className="flex flex-col min-h-screen">
            {/* ヘッダー部分 */}
            <div className="bg-white border-b border-slate-100 pt-6 px-4 md:px-8 pb-0">
                <div className="flex items-center gap-4 mb-6">
                    <Avatar className="h-16 w-16 border-2 border-slate-100 shadow-sm">
                        <AvatarImage src={team.logo_url || ""} className="object-cover" />
                        <AvatarFallback className="bg-primary/5 text-primary text-xl font-bold">
                            {team.name[0]}
                        </AvatarFallback>
                    </Avatar>
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <h1 className="text-2xl font-extrabold text-slate-800">{team.name}</h1>
                            {team.category === 'school' && (
                                <Badge variant="secondary" className="text-[10px]">学校・部活</Badge>
                            )}
                        </div>
                        <p className="text-xs text-slate-400 font-medium">Team ID: {team.id.slice(0, 8)}...</p>
                    </div>
                </div>

                {/* ナビゲーションタブ */}
                <TeamNav teamId={id} role={role} />
            </div>

            {/* コンテンツ部分 */}
            <div className="flex-1 p-4 md:p-8 bg-[#F8F9FA]">
                {children}
            </div>
        </div>
    );
}