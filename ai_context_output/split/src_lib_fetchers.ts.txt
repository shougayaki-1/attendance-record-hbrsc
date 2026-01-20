import { cache } from "react";
import { createClient } from "@/utils/supabase/server";
import { ROLES } from "@/lib/constants";
import { Role } from "@/lib/permissions";
import { GlobalData, UserPermissions } from "@/types/app";
import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";

export type UserContext = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    user: any;
    allTeamIds: string[];
    roleMap: Map<string, Role>;
    manageableTeamIds: Set<string>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    familyMembers: any[];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    familyUser: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    userProfile: any;
};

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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let familyMembers: any[] = [];
    let familyTeamIds: string[] = [];

    if (familyUser) {
        const { data } = await supabase.from("members")
            .select("id, name, team_id, avatar_url, graduation_year, group_members(group_id)")
            .eq("family_id", familyUser.family_id)
            .eq("status", "active"); // ★追加: アクティブなメンバーのみ取得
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

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const fetchLayoutDataInternal = async (userId: string, allTeamIds: string[], _manageableTeamIds: string[]) => {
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

    const [teamsRes, announcementsRes] = await Promise.all([
        allTeamIds.length > 0
            ? supabase.from("teams")
                .select("id, name, logo_url, category, event_type_config, grade_config, fiscal_year_start_month, fiscal_year_start_day")
                .in("id", allTeamIds)
                .order("name")
            : Promise.resolve({ data: [] }),

        allTeamIds.length > 0
            ? supabase.from("announcements")
                .select("id")
                .in("team_id", allTeamIds)
                .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
            : Promise.resolve({ data: [] }),
    ]);

    return {
        teams: teamsRes.data || [],
        announcements: announcementsRes.data || [],
        eventTemplates: [],
        locationTemplates: [],
        descTemplates: [],
        announcementTemplates: [],
        groups: [],
    };
};

export const getLayoutData = cache(async () => {
    const ctx = await getUserContext();
    if (!ctx) return null;

    const { user, allTeamIds, manageableTeamIds, roleMap, familyUser, userProfile } = ctx;
    const supabase = await createClient();

    const getCachedData = unstable_cache(
        async () => fetchLayoutDataInternal(user.id, allTeamIds, Array.from(manageableTeamIds)),
        [`layout-data-${user.id}`],
        {
            revalidate: 60,
            tags: [`layout-${user.id}`]
        }
    );

    const data = await getCachedData();

    let unreadCount = 0;
    const recentAnnouncements = data.announcements;

    if (recentAnnouncements.length > 0) {
        const { data: myReads } = await supabase
            .from("announcement_reads")
            .select("announcement_id")
            .eq("user_id", user.id)
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .in("announcement_id", recentAnnouncements.map((a: any) => a.id));
        const readIds = new Set(myReads?.map(r => r.announcement_id));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

    // ユーザーが持つ最高権限を判定
    const roles = Array.from(roleMap.values());
    const permissions: UserPermissions = {
        isFamily: !!familyUser,
        isOwner: roles.includes(ROLES.OWNER),
        isAdmin: roles.includes(ROLES.ADMIN),
        isManager: roles.includes(ROLES.MANAGER) || manageableTeamIds.size > 0,
        isCoach: roles.includes(ROLES.COACH)
    };

    return {
        user,
        unreadCount,
        globalData,
        permissions
    };
});