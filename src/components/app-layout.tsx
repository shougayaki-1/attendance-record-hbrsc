import { SidebarContent } from "./sidebar-content";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { createClient } from "@/utils/supabase/server";

export async function AppLayout({ children }: { children: React.ReactNode }) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return <>{children}</>;

    // --- 1. 基本権限情報 ---
    const { count: familyCount } = await supabase
        .from("family_users")
        .select("*", { count: 'exact', head: true })
        .eq("user_id", user.id);
    const isFamily = (familyCount || 0) > 0;

    const { data: adminRoles } = await supabase
        .from("team_admins")
        .select("role, team_id")
        .eq("user_id", user.id);

    const hasOwnerRole = adminRoles?.some(r => r.role === 'owner') ?? false;
    const hasStaffRole = adminRoles?.some(r => ['coach', 'manager', 'owner'].includes(r.role)) ?? false;

    const permissions = {
        isFamily: isFamily,
        isManager: hasStaffRole,
        isAdmin: hasOwnerRole,
    };

    // --- 2. 未読カウント ---
    const adminTeamIds = adminRoles?.map(r => r.team_id) || [];
    const { data: familyMembers } = await supabase
        .from("members")
        .select("team_id, family_users!inner(user_id)")
        .eq("family_users.user_id", user.id);
    const familyTeamIds = familyMembers?.map(m => m.team_id) || [];
    const allTeamIds = Array.from(new Set([...adminTeamIds, ...familyTeamIds]));

    let unreadCount = 0;
    if (allTeamIds.length > 0) {
        const { data: recentAnnouncements } = await supabase
            .from("announcements")
            .select("id")
            .in("team_id", allTeamIds)
            .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

        if (recentAnnouncements && recentAnnouncements.length > 0) {
            const { data: myReads } = await supabase
                .from("announcement_reads")
                .select("announcement_id")
                .eq("user_id", user.id)
                .in("announcement_id", recentAnnouncements.map(a => a.id));
            const readIds = new Set(myReads?.map(r => r.announcement_id));
            unreadCount = recentAnnouncements.filter(a => !readIds.has(a.id)).length;
        }
    }

    // --- 3. チーム一覧 & テンプレート一括取得 (Global Action用) ---
    const { data: myTeams } = await supabase
        .from("teams")
        .select("id, name, logo_url, category, event_type_config, default_event_template_id, grade_config") // 必要な情報を全て取得
        .or(`owner_id.eq.${user.id},id.in.(select team_id from team_admins where user_id.eq.${user.id})`);

    let globalData = {
        teams: myTeams || [],
        eventTemplates: [] as any[],
        locationTemplates: [] as any[],
        descTemplates: [] as any[],
    };

    // 管理者権限があるチームがあれば、テンプレートも取得しておく
    if (hasStaffRole && myTeams && myTeams.length > 0) {
        const myTeamIds = myTeams.map(t => t.id);
        const [et, lt, dt] = await Promise.all([
            supabase.from("event_templates").select("*").in("team_id", myTeamIds),
            supabase.from("location_templates").select("*").in("team_id", myTeamIds),
            supabase.from("description_templates").select("*").in("team_id", myTeamIds),
        ]);
        globalData.eventTemplates = et.data || [];
        globalData.locationTemplates = lt.data || [];
        globalData.descTemplates = dt.data || [];
    }

    return (
        <div className="flex min-h-screen w-full bg-[#F8F9FA]">
            <aside className="hidden md:block w-72 border-r bg-white fixed inset-y-0 z-30 shadow-sm">
                <SidebarContent
                    email={user.email || ""}
                    permissions={permissions}
                    unreadCount={unreadCount}
                    teams={globalData.teams} // チーム一覧
                    globalData={globalData} // モーダル用データ
                />
            </aside>

            <div className="flex-1 flex flex-col md:pl-72">
                <header className="md:hidden flex h-14 items-center gap-4 border-b bg-white px-6 sticky top-0 z-40">
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button variant="ghost" size="icon" className="-ml-2">
                                <Menu className="h-6 w-6" />
                                <span className="sr-only">メニューを開く</span>
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="left" className="p-0 w-72">
                            <SidebarContent
                                email={user.email || ""}
                                permissions={permissions}
                                unreadCount={unreadCount}
                                teams={globalData.teams}
                                globalData={globalData}
                            />
                        </SheetContent>
                    </Sheet>
                    <div className="font-bold font-display text-primary">Attendance</div>
                </header>

                <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
                    {children}
                </main>
            </div>
        </div>
    );
}