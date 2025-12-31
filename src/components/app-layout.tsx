import { SidebarContent } from "./sidebar-content";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "./mobile-nav";
import { MobileCreateFab } from "./mobile-create-fab";
import { RealtimeTracker } from "./realtime-tracker";
import { MobileHeader } from "./mobile-header";

export async function AppLayout({ children }: { children: React.ReactNode }) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return <>{children}</>;

    // --- 1. 基本情報を並列取得 ---
    // ここは配列リテラルで渡しているため、型推論が柔軟に働きエラーになりにくい箇所です
    const [familyRes, adminRes, ownedRes] = await Promise.all([
        supabase.from("family_users").select("family_id").eq("user_id", user.id).single(),
        supabase.from("team_admins").select("role, team_id").eq("user_id", user.id),
        supabase.from("teams").select("id").eq("owner_id", user.id)
    ]);

    const familyUser = familyRes.data;
    const adminRoles = adminRes.data;
    const ownedTeams = ownedRes.data;

    const isFamily = !!familyUser;
    const hasOwnerRole = adminRoles?.some(r => r.role === 'owner') ?? false;
    const hasStaffRole = adminRoles?.some(r => ['coach', 'manager', 'owner'].includes(r.role)) ?? false;
    const permissions = { isFamily, isManager: hasStaffRole, isAdmin: hasOwnerRole };

    // ID収集
    const adminTeamIds = adminRoles?.map(r => r.team_id) || [];
    const ownedTeamIds = ownedTeams?.map(t => t.id) || [];
    let familyTeamIds: string[] = [];

    if (familyUser) {
        const { data: familyMembers } = await supabase.from("members").select("team_id").eq("family_id", familyUser.family_id);
        familyTeamIds = familyMembers?.map(m => m.team_id) || [];
    }

    const allTeamIds = Array.from(new Set([...adminTeamIds, ...familyTeamIds, ...ownedTeamIds]));
    const manageableTeamIds = Array.from(new Set([...adminTeamIds, ...ownedTeamIds]));

    // --- 2. チームデータと未読、テンプレートを並列取得 ---

    const promises: Promise<any>[] = [];

    // A. チーム一覧
    if (allTeamIds.length > 0) {
        promises.push(
            supabase.from("teams")
                .select("id, name, logo_url, category, event_type_config, default_event_template_id, grade_config")
                .in("id", allTeamIds)
                .order("name") as unknown as Promise<any> // ★修正: as unknown as Promise<any>
        );
    } else {
        promises.push(Promise.resolve({ data: [] }));
    }

    // B. 未読カウント用のお知らせ
    if (allTeamIds.length > 0) {
        promises.push(
            supabase.from("announcements")
                .select("id")
                .in("team_id", allTeamIds)
                .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()) as unknown as Promise<any> // ★修正
        );
    } else {
        promises.push(Promise.resolve({ data: [] }));
    }

    // C. テンプレート類 (管理者のみ)
    if (manageableTeamIds.length > 0) {
        // ★修正: 全て as unknown as Promise<any> を追加
        promises.push(supabase.from("event_templates").select("*").in("team_id", manageableTeamIds) as unknown as Promise<any>);
        promises.push(supabase.from("location_templates").select("*").in("team_id", manageableTeamIds) as unknown as Promise<any>);
        promises.push(supabase.from("description_templates").select("*").in("team_id", manageableTeamIds) as unknown as Promise<any>);
        promises.push(supabase.from("announcement_templates").select("*").in("team_id", manageableTeamIds) as unknown as Promise<any>);
    } else {
        promises.push(Promise.resolve({ data: [] }));
        promises.push(Promise.resolve({ data: [] }));
        promises.push(Promise.resolve({ data: [] }));
        promises.push(Promise.resolve({ data: [] }));
    }

    // 一括待機
    const [
        teamsRes,
        announcementsRes,
        etRes, ltRes, dtRes, atRes
    ] = await Promise.all(promises);

    const myTeams = teamsRes.data || [];

    // 未読計算
    let unreadCount = 0;
    const recentAnnouncements = announcementsRes.data || [];
    if (recentAnnouncements.length > 0) {
        const { data: myReads } = await supabase
            .from("announcement_reads")
            .select("announcement_id")
            .eq("user_id", user.id)
            .in("announcement_id", recentAnnouncements.map((a: any) => a.id));
        const readIds = new Set(myReads?.map(r => r.announcement_id));
        unreadCount = recentAnnouncements.filter((a: any) => !readIds.has(a.id)).length;
    }

    let globalData = {
        teams: myTeams,
        eventTemplates: etRes.data || [],
        locationTemplates: ltRes.data || [],
        descTemplates: dtRes.data || [],
        announcementTemplates: atRes.data || [],
    };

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
                <MobileHeader
                    email={user.email || ""}
                    permissions={permissions}
                    unreadCount={unreadCount}
                    teams={globalData.teams}
                    globalData={globalData}
                />

                <main className="flex-1 max-w-7xl mx-auto w-full">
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

            {permissions.isManager && (
                <MobileCreateFab
                    teams={globalData.teams}
                    eventTemplates={globalData.eventTemplates}
                    locationTemplates={globalData.locationTemplates}
                    descTemplates={globalData.descTemplates}
                    announcementTemplates={globalData.announcementTemplates}
                />
            )}

            <RealtimeTracker />
        </div>
    );
}