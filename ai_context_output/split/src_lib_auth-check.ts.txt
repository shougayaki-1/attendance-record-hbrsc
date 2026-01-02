import { TypedSupabaseClient } from "@/utils/supabase/server";
import { ROLES } from "@/lib/constants";

type AdminRole = 'owner' | 'admin' | 'manager' | 'coach';

async function checkRole(
    supabase: TypedSupabaseClient,
    teamId: string,
    userId: string,
    allowedRoles: AdminRole[]
): Promise<boolean> {
    const { data: team } = await supabase
        .from("teams")
        .select("owner_id")
        .eq("id", teamId)
        .single();

    if (team?.owner_id === userId) return true;

    const { data: admin } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", teamId)
        .eq("user_id", userId)
        .single();

    if (!admin) return false;
    return allowedRoles.includes(admin.role as AdminRole);
}

export async function requireAdminRole(supabase: TypedSupabaseClient, teamId: string, userId: string) {
    return checkRole(supabase, teamId, userId, [ROLES.ADMIN]);
}

export async function requireManagerRole(supabase: TypedSupabaseClient, teamId: string, userId: string) {
    return checkRole(supabase, teamId, userId, [ROLES.ADMIN, ROLES.MANAGER]);
}

export async function requireCoachRole(supabase: TypedSupabaseClient, teamId: string, userId: string) {
    return checkRole(supabase, teamId, userId, [ROLES.ADMIN, ROLES.MANAGER, ROLES.COACH]);
}