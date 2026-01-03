import { SidebarContent } from "./sidebar-content";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "./mobile-nav";
import { MobileCreateFab } from "./mobile-create-fab";
import { RealtimeTracker } from "./realtime-tracker";
import { MobileHeader } from "./mobile-header";
import { Role } from "@/lib/permissions";
import { GlobalData } from "@/types/app";

export async function AppLayout({ children }: { children: React.ReactNode }) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return <>{children}</>;

    const [familyRes, adminRes, ownedRes, profileRes] = await Promise.all([
        supabase.from("family_users").select("family_id").eq("user_id", user.id).single(),
        supabase.from("team_admins").select("role, team_id").eq("user_id", user.id),
        supabase.from("teams").select("id").eq("owner_id", user.id),
        supabase.from("profiles").select("avatar_url, name").eq("id", user.id).single()
    ]);

    const familyUser = familyRes.data;
    const adminRoles = adminRes.data || [];
    const ownedTeams = ownedRes.data || [];
    const userProfile = profileRes.data;

    const userRolesMap = new Map<string, Role>();
    ownedTeams.forEach((t) => userRolesMap.set(t.id, 'owner'));
    adminRoles.forEach((r) => {
        if (!userRolesMap.has(r.team_id)) userRolesMap.set(r.team_id, r.role as Role);
    });

    let familyTeamIds: string[] = [];
    if (familyUser) {
        const { data: familyMembers } = await supabase.from("members").select("team_id").eq("family_id", familyUser.family_id);
        familyTeamIds = familyMembers?.map(m => m.team_id) || [];
        familyTeamIds.forEach(id => {
            if (!userRolesMap.has(id)) userRolesMap.set(id, 'general');
        });
    }

    const allTeamIds = Array.from(userRolesMap.keys());
    const manageableTeamIds = Array.from(userRolesMap.entries())
        .filter(([_, role]) => ['owner', 'admin', 'manager'].includes(role))
        .map(([id]) => id);

    // 並列データ取得
    const [teamsRes, announcementsRes, etRes, ltRes, dtRes, atRes, groupsRes] = await Promise.all([
        allTeamIds.length > 0
            ? supabase.from("teams").select("id, name, logo_url, category, event_type_config, grade_config, fiscal_year_start_month, fiscal_year_start_day").in("id", allTeamIds).order("name")
            : Promise.resolve({ data: [] }),

        allTeamIds.length > 0
            ? supabase.from("announcements").select("id").in("team_id", allTeamIds).gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
            : Promise.resolve({ data: [] }),

        manageableTeamIds.length > 0 ? supabase.from("event_templates").select("*").in("team_id", manageableTeamIds) : Promise.resolve({ data: [] }),
        manageableTeamIds.length > 0 ? supabase.from("location_templates").select("*").in("team_id", manageableTeamIds) : Promise.resolve({ data: [] }),
        manageableTeamIds.length > 0 ? supabase.from("description_templates").select("*").in("team_id", manageableTeamIds) : Promise.resolve({ data: [] }),
        manageableTeamIds.length > 0 ? supabase.from("announcement_templates").select("*").in("team_id", manageableTeamIds) : Promise.resolve({ data: [] }),
        manageableTeamIds.length > 0 ? supabase.from("groups").select("*").in("team_id", manageableTeamIds).order("name") : Promise.resolve({ data: [] }),
    ]);

    const myTeams = teamsRes.data || [];

    let unreadCount = 0;
    const recentAnnouncements = announcementsRes.data || [];
    if (recentAnnouncements.length > 0) {
        const { data: myReads } = await supabase
            .from("announcement_reads")
            .select("announcement_id")
            .eq("user_id", user.id)
            .in("announcement_id", recentAnnouncements.map((a) => a.id));
        const readIds = new Set(myReads?.map(r => r.announcement_id));
        unreadCount = recentAnnouncements.filter((a) => !readIds.has(a.id)).length;
    }

    const globalData: GlobalData = {
        teams: myTeams,
        groups: groupsRes.data || [],
        eventTemplates: etRes.data || [],
        locationTemplates: ltRes.data || [],
        descTemplates: dtRes.data || [],
        announcementTemplates: atRes.data || [],
        userRolesMap: Object.fromEntries(userRolesMap),
        userAvatarUrl: userProfile?.avatar_url || null,
        userName: userProfile?.name || null,
    };

    const permissions = {
        isFamily: !!familyUser,
        isManager: manageableTeamIds.length > 0,
        isAdmin: ownedTeams.length > 0
    };

    return (
        // ★修正: overflow-x-hidden をルートに追加して横スクロールを完全に防止
        <div className="flex min-h-screen w-full bg-[#F8F9FA] overflow-x-hidden">
            <aside className="hidden md:block w-80 border-r bg-white fixed inset-y-0 z-30 shadow-sm">
                <SidebarContent
                    email={user.email || ""}
                    permissions={permissions}
                    unreadCount={unreadCount}
                    teams={globalData.teams}
                    globalData={globalData}
                />
            </aside>

            {/* ★修正: w-full と overflow-x-hidden をここにも追加して、メインコンテンツのはみ出しを確実に防ぐ */}
            <div className="flex-1 flex flex-col md:pl-80 mb-16 md:mb-0 w-full max-w-full overflow-x-hidden">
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

            {manageableTeamIds.length > 0 && (
                <MobileCreateFab
                    teams={globalData.teams.filter((t) => manageableTeamIds.includes(t.id))}
                    groups={globalData.groups}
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