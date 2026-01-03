import { cache } from "react";
import { createClient } from "@/utils/supabase/server";
import { ROLES } from "@/lib/constants";
import { Role } from "@/lib/permissions";
import { GlobalData, UserPermissions } from "@/types/app";
import { unstable_cache } from "next/cache";
// ★追加: Cookieを使わないクライアント作成用
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";

export type UserContext = {
    user: any;
    allTeamIds: string[];
    roleMap: Map<string, Role>;
    manageableTeamIds: Set<string>;
    familyMembers: any[];
    familyUser: any;
    userProfile: any;
};

// ユーザー認証は動的なので cache (Request Memoization) のみ
export const getUserContext = cache(async (): Promise<UserContext | null> => {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const [adminRes, familyRes, ownedRes, profileRes] = await Promise.all([
        supabase.from("team_admins").select("team_id, role").eq("user_id", user.id),
        supabase.from("family_users").select("family_id").eq("user_id", user.id).single(),
        supabase.from("teams").select("id").eq("owner_id", user.id),
        supabase.from("profiles").select("*").eq("id", user.id).single()
    ]);

    const adminRoles = adminRes.data || [];
    const familyUser = familyRes.data;
    const ownedTeams = ownedRes.data || [];
    const userProfile = profileRes.data;

    let familyMembers: any[] = [];
    let familyTeamIds: string[] = [];

    if (familyUser) {
        const { data } = await supabase.from("members")
            .select("id, name, team_id, avatar_url, graduation_year, group_members(group_id)")
            .eq("family_id", familyUser.family_id);
        familyMembers = data || [];
        familyTeamIds = familyMembers.map(m => m.team_id);
    }

    const roleMap = new Map<string, Role>();
    ownedTeams.forEach(t => roleMap.set(t.id, ROLES.OWNER));
    adminRoles.forEach(a => {
        if (!roleMap.has(a.team_id)) roleMap.set(a.team_id, a.role as Role);
    });

    familyTeamIds.forEach(id => {
        if (!roleMap.has(id)) roleMap.set(id, ROLES.GENERAL);
    });

    const allTeamIds = Array.from(roleMap.keys());

    const manageableTeamIds = new Set<string>();
    roleMap.forEach((role, teamId) => {
        if (role === 'owner' || role === 'admin' || role === 'manager') {
            manageableTeamIds.add(teamId);
        }
    });

    return {
        user,
        allTeamIds,
        roleMap,
        manageableTeamIds,
        familyMembers,
        familyUser,
        userProfile
    };
});

// ★キャッシュされるデータ取得関数 (DBアクセス部分)
// Cookie依存の createClient ではなく、Service Role Key を使った Admin Client を使用する
const fetchLayoutDataInternal = async (userId: string, allTeamIds: string[], manageableTeamIds: string[]) => {
    // ★修正: Admin Clientの作成
    const supabase = createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );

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

    return {
        teams: teamsRes.data || [],
        announcements: announcementsRes.data || [],
        eventTemplates: etRes.data || [],
        locationTemplates: ltRes.data || [],
        descTemplates: dtRes.data || [],
        announcementTemplates: atRes.data || [],
        groups: groupsRes.data || [],
    };
};

export const getLayoutData = cache(async () => {
    const ctx = await getUserContext();
    if (!ctx) return null;

    const { user, allTeamIds, manageableTeamIds, roleMap, familyUser, userProfile } = ctx;
    const supabase = await createClient(); // ここはキャッシュ外なので通常クライアントでOK

    const getCachedData = unstable_cache(
        async () => fetchLayoutDataInternal(user.id, allTeamIds, Array.from(manageableTeamIds)),
        [`layout-data-${user.id}`], // キャッシュキー
        {
            revalidate: 60, // 60秒間はキャッシュを維持
            tags: [`layout-${user.id}`]
        }
    );

    const data = await getCachedData();

    // 未読カウント計算 (ここは動的なのでキャッシュしない)
    let unreadCount = 0;
    const recentAnnouncements = data.announcements;

    if (recentAnnouncements.length > 0) {
        const { data: myReads } = await supabase
            .from("announcement_reads")
            .select("announcement_id")
            .eq("user_id", user.id)
            .in("announcement_id", recentAnnouncements.map((a: any) => a.id));
        const readIds = new Set(myReads?.map(r => r.announcement_id));
        unreadCount = recentAnnouncements.filter((a: any) => !readIds.has(a.id)).length;
    }

    const globalData: GlobalData = {
        teams: data.teams,
        groups: data.groups,
        eventTemplates: data.eventTemplates,
        locationTemplates: data.locationTemplates,
        descTemplates: data.descTemplates,
        announcementTemplates: data.announcementTemplates,
        userRolesMap: Object.fromEntries(roleMap),
        userAvatarUrl: userProfile?.avatar_url || null,
        userName: userProfile?.name || null,
    };

    const permissions: UserPermissions = {
        isFamily: !!familyUser,
        isManager: manageableTeamIds.size > 0,
        isAdmin: Array.from(roleMap.values()).includes(ROLES.OWNER)
    };

    return {
        user,
        unreadCount,
        globalData,
        permissions
    };
});