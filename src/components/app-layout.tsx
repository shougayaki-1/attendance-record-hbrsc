import { SidebarContent } from "./sidebar-content";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "./mobile-nav";
// ★追加: モバイル用FABと新規作成コンポーネント用
import { MobileCreateFab } from "./mobile-create-fab";

export async function AppLayout({ children }: { children: React.ReactNode }) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return <>{children}</>;

    // --- 1. 基本権限情報 & チームIDの収集 ---
    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
    const isFamily = !!familyUser;

    const { data: adminRoles } = await supabase.from("team_admins").select("role, team_id").eq("user_id", user.id);
    const hasOwnerRole = adminRoles?.some(r => r.role === 'owner') ?? false;
    const hasStaffRole = adminRoles?.some(r => ['coach', 'manager', 'owner'].includes(r.role)) ?? false;

    const permissions = { isFamily, isManager: hasStaffRole, isAdmin: hasOwnerRole };

    const adminTeamIds = adminRoles?.map(r => r.team_id) || [];
    let familyTeamIds: string[] = [];
    if (familyUser) {
        const { data: familyMembers } = await supabase.from("members").select("team_id").eq("family_id", familyUser.family_id);
        familyTeamIds = familyMembers?.map(m => m.team_id) || [];
    }
    const { data: ownedTeams } = await supabase.from("teams").select("id").eq("owner_id", user.id);
    const ownedTeamIds = ownedTeams?.map(t => t.id) || [];
    const allTeamIds = Array.from(new Set([...adminTeamIds, ...familyTeamIds, ...ownedTeamIds]));

    // --- 2. 未読カウント ---
    let unreadCount = 0;
    if (allTeamIds.length > 0) {
        const { data: recentAnnouncements } = await supabase
            .from("announcements")
            .select("id")
            .in("team_id", allTeamIds)
            .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

        if (recentAnnouncements && recentAnnouncements.length > 0) {
            const { data: myReads } = await supabase.from("announcement_reads").select("announcement_id").eq("user_id", user.id).in("announcement_id", recentAnnouncements.map(a => a.id));
            const readIds = new Set(myReads?.map(r => r.announcement_id));
            unreadCount = recentAnnouncements.filter(a => !readIds.has(a.id)).length;
        }
    }

    // --- 3. チーム一覧 & テンプレート一括取得 ---
    let myTeams: any[] = [];
    if (allTeamIds.length > 0) {
        const { data } = await supabase.from("teams").select("id, name, logo_url, category, event_type_config, default_event_template_id, grade_config").in("id", allTeamIds).order("name");
        myTeams = data || [];
    }

    let globalData = {
        teams: myTeams,
        eventTemplates: [] as any[],
        locationTemplates: [] as any[],
        descTemplates: [] as any[],
        announcementTemplates: [] as any[], // 追加
    };

    const manageableTeamIds = Array.from(new Set([...adminTeamIds, ...ownedTeamIds]));
    if (manageableTeamIds.length > 0) {
        const [et, lt, dt, at] = await Promise.all([
            supabase.from("event_templates").select("*").in("team_id", manageableTeamIds),
            supabase.from("location_templates").select("*").in("team_id", manageableTeamIds),
            supabase.from("description_templates").select("*").in("team_id", manageableTeamIds),
            // ★追加: お知らせテンプレート取得
            supabase.from("announcement_templates").select("*").in("team_id", manageableTeamIds),
        ]);
        globalData.eventTemplates = et.data || [];
        globalData.locationTemplates = lt.data || [];
        globalData.descTemplates = dt.data || [];
        globalData.announcementTemplates = at.data || [];
    }

    return (
        <div className="flex min-h-screen w-full bg-[#F8F9FA]">
            <aside className="hidden md:block w-72 border-r bg-white fixed inset-y-0 z-30 shadow-sm">
                <SidebarContent
                    email={user.email || ""}
                    permissions={permissions}
                    unreadCount={unreadCount}
                    teams={globalData.teams}
                    globalData={globalData}
                />
            </aside>

            <div className="flex-1 flex flex-col md:pl-72 mb-16 md:mb-0">
                <header className="md:hidden flex h-14 items-center justify-center border-b bg-white sticky top-0 z-40">
                    <div className="font-bold font-display text-primary text-lg">Attendance</div>
                </header>
                <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
                    {children}
                </main>
            </div>

            <MobileNav
                email={user.email || ""}
                permissions={permissions}
                unreadCount={unreadCount}
                teams={globalData.teams}
                globalData={globalData}
            />

            {/* ★追加: モバイル用FAB (管理者のみ) */}
            {permissions.isManager && (
                <MobileCreateFab
                    teams={globalData.teams}
                    eventTemplates={globalData.eventTemplates}
                    locationTemplates={globalData.locationTemplates}
                    descTemplates={globalData.descTemplates}
                    announcementTemplates={globalData.announcementTemplates}
                />
            )}
        </div>
    );
}