import { SidebarContent } from "./sidebar-content";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "./mobile-nav";
import { MobileCreateFab } from "./mobile-create-fab";
import { RealtimeTracker } from "./realtime-tracker";
import { MobileHeader } from "./mobile-header";
import { Role } from "@/lib/permissions"; // ★追加

export async function AppLayout({ children }: { children: React.ReactNode }) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return <>{children}</>;

    // 1. 各種データの並列取得
    const [familyRes, adminRes, ownedRes] = await Promise.all([
        supabase.from("family_users").select("family_id").eq("user_id", user.id).single(),
        supabase.from("team_admins").select("role, team_id").eq("user_id", user.id),
        supabase.from("teams").select("id").eq("owner_id", user.id)
    ]);

    const familyUser = familyRes.data;
    const adminRoles = adminRes.data || [];
    const ownedTeams = ownedRes.data || [];

    // ★修正: チームごとのロールをマップ化
    const userRolesMap = new Map<string, Role>();

    // A. オーナー権限 (最強)
    ownedTeams.forEach((t: any) => userRolesMap.set(t.id, 'owner'));

    // B. 管理者・スタッフ権限 (Ownerでない場合のみセット)
    adminRoles.forEach((r: any) => {
        if (!userRolesMap.has(r.team_id)) {
            userRolesMap.set(r.team_id, r.role as Role);
        }
    });

    // C. 一般メンバー権限 (まだロールがないチームのみ)
    let familyTeamIds: string[] = [];
    if (familyUser) {
        const { data: familyMembers } = await supabase.from("members").select("team_id").eq("family_id", familyUser.family_id);
        familyTeamIds = familyMembers?.map(m => m.team_id) || [];
        familyTeamIds.forEach(id => {
            if (!userRolesMap.has(id)) userRolesMap.set(id, 'general');
        });
    }

    // 全チームIDリスト
    const allTeamIds = Array.from(userRolesMap.keys());

    // イベント作成などが可能なチームIDリスト (Manager以上)
    // role: 'owner' | 'admin' | 'manager'
    const manageableTeamIds = Array.from(userRolesMap.entries())
        .filter(([_, role]) => ['owner', 'admin', 'manager'].includes(role))
        .map(([id]) => id);

    // --- 2. データ取得 ---
    const promises: Promise<any>[] = [];

    // A. チーム一覧
    if (allTeamIds.length > 0) {
        promises.push(
            supabase.from("teams")
                .select("id, name, logo_url, category, event_type_config, default_event_template_id, grade_config")
                .in("id", allTeamIds)
                .order("name") as unknown as Promise<any>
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
                .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()) as unknown as Promise<any>
        );
    } else {
        promises.push(Promise.resolve({ data: [] }));
    }

    // C. テンプレート類 (Manager以上のチームのみ)
    if (manageableTeamIds.length > 0) {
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

    const [teamsRes, announcementsRes, etRes, ltRes, dtRes, atRes] = await Promise.all(promises);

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

    // グローバルデータ構築
    let globalData = {
        teams: myTeams,
        eventTemplates: etRes.data || [],
        locationTemplates: ltRes.data || [],
        descTemplates: dtRes.data || [],
        announcementTemplates: atRes.data || [],
        // ★追加: ユーザーのロールマップ (ID -> Role)
        userRolesMap: Object.fromEntries(userRolesMap)
    };

    // UI互換用 (もう詳細なロール制御をするため、これらの単純フラグはあまり使わなくなりますが、念のため残す)
    const permissions = {
        isFamily: !!familyUser,
        isManager: manageableTeamIds.length > 0,
        isAdmin: ownedTeams.length > 0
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

            {/* Manager以上のチームが1つでもあればFABを表示 */}
            {manageableTeamIds.length > 0 && (
                <MobileCreateFab
                    // Manager以上の権限を持つチームだけに絞って渡す
                    teams={globalData.teams.filter((t: any) => manageableTeamIds.includes(t.id))}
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