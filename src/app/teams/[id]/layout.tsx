import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TeamNav } from "@/components/team-nav";
import { Metadata } from "next";
import { Role, getRoleLabel } from "@/lib/permissions";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
    const { id } = await params;
    const supabase = await createClient();
    const { data: team } = await supabase.from("teams").select("name").eq("id", id).single();
    return { title: team ? `${team.name} | Attendance` : "Team Dashboard" };
}

export default async function TeamLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const { data: team, error } = await supabase.from("teams").select("*").eq("id", id).single();
    if (error || !team) notFound();

    let role: Role = 'general';

    if (team.owner_id === user.id) {
        role = 'owner';
    } else {
        const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", id).eq("user_id", user.id).single();
        if (admin) {
            role = admin.role as Role;
        } else {
            const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
            if (familyUser) {
                const { count } = await supabase.from("members").select("*", { count: 'exact', head: true }).eq("team_id", id).eq("family_id", familyUser.family_id);
                if (!count) redirect("/");
            } else {
                redirect("/");
            }
        }
    }

    // デザイン修正: 画面幅いっぱいの四角いヘッダーをやめ、角丸カードで統一感を出す
    return (
        <div className="flex flex-col min-h-screen bg-[#F8F9FA] w-full max-w-[100vw] overflow-x-hidden">
            {/* メインエリア全体に余白を設定 */}
            <div className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full pb-24 space-y-6">

                {/* ヘッダーカード: チーム情報 + ナビゲーション */}
                <div className="bg-white rounded-[2rem] border border-slate-100 shadow-soft overflow-hidden">
                    <div className="px-6 py-6 md:px-8">
                        <div className="flex items-center gap-4">
                            <Avatar className="h-16 w-16 md:h-20 md:w-20 border-2 border-slate-50 shadow-soft flex-shrink-0 rounded-[1.2rem]">
                                <AvatarImage src={team.logo_url || ""} className="object-cover" />
                                <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold font-display rounded-[1.2rem]">
                                    {team.name.slice(0, 1)}
                                </AvatarFallback>
                            </Avatar>

                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                    <h1 className="text-xl md:text-3xl font-bold text-slate-800 truncate">
                                        {team.name}
                                    </h1>
                                    <Badge variant={team.category === "school" ? "default" : "secondary"} className="rounded-md text-[10px] px-1.5 h-5 flex-shrink-0">
                                        {team.category === "school" ? "SCHOOL" : "CLUB"}
                                    </Badge>
                                    {role !== 'general' && (
                                        <Badge variant="outline" className="text-primary border-primary bg-primary/5 text-[10px] px-1.5 h-5 flex-shrink-0">
                                            {getRoleLabel(role)}
                                        </Badge>
                                    )}
                                </div>
                                <p className="text-xs text-slate-400 font-mono truncate">ID: {team.id}</p>
                            </div>
                        </div>
                    </div>

                    {/* ナビゲーション */}
                    <TeamNav teamId={id} role={role} />
                </div>

                {/* メインコンテンツ */}
                <div className="w-full">
                    {children}
                </div>
            </div>
        </div>
    );
}