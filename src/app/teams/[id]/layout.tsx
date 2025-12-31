import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TeamNav } from "@/components/team-nav";
import { Metadata } from "next"; // ★追加

type Props = {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
};

// ★追加: 動的メタデータ生成
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
    const { id } = await params;
    const supabase = await createClient();

    // チーム名だけ取得して軽量化
    const { data: team } = await supabase
        .from("teams")
        .select("name")
        .eq("id", id)
        .single();

    return {
        title: team ? `${team.name} | Attendance` : "Team Dashboard",
    };
}

export default async function TeamLayout({ children, params }: Props) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const { data: team, error } = await supabase.from("teams").select("*").eq("id", id).single();
    if (error || !team) notFound();

    const { data: adminRole } = await supabase.from("team_admins").select("role").eq("team_id", id).eq("user_id", user.id).single();
    const isManager = !!adminRole;

    if (!isManager) {
        const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
        if (familyUser) {
            const { count } = await supabase.from("members").select("*", { count: 'exact', head: true }).eq("team_id", id).eq("family_id", familyUser.family_id);
            if (!count) redirect("/");
        } else {
            redirect("/");
        }
    }

    return (
        <div className="flex flex-col min-h-screen bg-[#F8F9FA] w-full max-w-[100vw] overflow-x-hidden">
            {/* ヘッダーエリア */}
            <div className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm w-full">
                <div className="px-4 py-4 md:px-8 md:pt-6 md:pb-0">
                    <div className="flex items-center gap-3 mb-2 md:mb-4">
                        <Avatar className="h-12 w-12 md:h-16 md:w-16 border-2 border-slate-50 shadow-soft flex-shrink-0">
                            <AvatarImage src={team.logo_url || ""} className="object-cover" />
                            <AvatarFallback className="bg-primary/10 text-primary text-lg md:text-2xl font-bold font-display">
                                {team.name.slice(0, 1)}
                            </AvatarFallback>
                        </Avatar>

                        {/* テキストエリアのはみ出し防止 */}
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 overflow-hidden">
                                <h1 className="text-lg md:text-2xl font-bold text-slate-800 truncate">
                                    {team.name}
                                </h1>
                                <Badge variant={team.category === "school" ? "default" : "secondary"} className="rounded-md text-[10px] px-1.5 h-5 flex-shrink-0">
                                    {team.category === "school" ? "SCHOOL" : "CLUB"}
                                </Badge>
                                {isManager && (
                                    <Badge variant="outline" className="text-primary border-primary bg-primary/5 text-[10px] px-1.5 h-5 flex-shrink-0">
                                        ADMIN
                                    </Badge>
                                )}
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5 font-mono truncate">ID: {team.id.slice(0, 8)}...</p>
                        </div>
                    </div>
                </div>

                <TeamNav teamId={id} isManager={isManager} />
            </div>

            {/* メインコンテンツエリア */}
            <div className="flex-1 p-4 md:p-8 w-full max-w-full overflow-x-hidden pb-24">
                <div className="max-w-7xl mx-auto w-full">
                    {children}
                </div>
            </div>
        </div>
    );
}