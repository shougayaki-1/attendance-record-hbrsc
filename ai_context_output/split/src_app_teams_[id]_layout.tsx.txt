import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TeamNav } from "@/components/team-nav";

export default async function TeamLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    // 1. チーム情報の取得
    const { data: team, error } = await supabase
        .from("teams")
        .select("*")
        .eq("id", id)
        .single();

    if (error || !team) notFound();

    // 2. 権限チェック (Admin/Managerかどうか)
    const { data: adminRole } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", id)
        .eq("user_id", user.id)
        .single();

    const isManager = !!adminRole;

    // 3. 所属チェック (Adminでなければ、Memberとして所属しているか確認)
    if (!isManager) {
        // 自分の家族IDを取得
        const { data: familyUser } = await supabase
            .from("family_users")
            .select("family_id")
            .eq("user_id", user.id)
            .single();

        if (familyUser) {
            const { count } = await supabase
                .from("members")
                .select("*", { count: 'exact', head: true })
                .eq("team_id", id)
                .eq("family_id", familyUser.family_id);

            // 所属していない場合はアクセス拒否 (トップへ)
            if (!count) redirect("/");
        } else {
            redirect("/");
        }
    }

    return (
        <div className="flex flex-col min-h-screen bg-background">
            {/* チームヘッダー */}
            <div className="bg-surface border-b px-6 pt-6 pb-0 shadow-sm sticky top-0 z-20">
                <div className="flex items-center gap-4 mb-6">
                    <Avatar className="h-16 w-16 border-2 border-white shadow-soft">
                        <AvatarImage src={team.logo_url || ""} className="object-cover" />
                        <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold font-display">
                            {team.name.slice(0, 1)}
                        </AvatarFallback>
                    </Avatar>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold text-text-main">{team.name}</h1>
                            <Badge variant={team.category === "school" ? "default" : "secondary"} className="rounded-md">
                                {team.category === "school" ? "SCHOOL" : "CLUB"}
                            </Badge>
                            {isManager && (
                                <Badge variant="outline" className="text-primary border-primary bg-primary/5">
                                    ADMIN
                                </Badge>
                            )}
                        </div>
                        <p className="text-sm text-text-sub mt-1 font-mono">ID: {team.id.slice(0, 8)}...</p>
                    </div>
                </div>

                {/* タブナビゲーション */}
                <TeamNav teamId={id} isManager={isManager} />
            </div>

            {/* 各ページの内容 */}
            <div className="flex-1 p-6 max-w-7xl mx-auto w-full">
                {children}
            </div>
        </div>
    );
}