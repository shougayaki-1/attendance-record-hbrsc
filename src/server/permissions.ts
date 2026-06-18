import "server-only";

import { createAdminClient } from "@/server/admin-client";
import { ApiError } from "@/server/api-errors";

export async function requireManager(userId: string, teamId: string) {
    const admin = createAdminClient();
    const [{ data: team }, { data: role }] = await Promise.all([
        admin.from("teams").select("owner_id").eq("id", teamId).maybeSingle(),
        admin.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).maybeSingle(),
    ]);
    if (!team) throw new ApiError("チームが見つかりません", 404);
    if (team.owner_id !== userId && !["admin", "manager"].includes(role?.role ?? "")) {
        throw new ApiError("権限がありません", 403);
    }
}

export async function requireAdmin(userId: string, teamId: string) {
    const admin = createAdminClient();
    const [{ data: team }, { data: role }] = await Promise.all([
        admin.from("teams").select("owner_id").eq("id", teamId).maybeSingle(),
        admin.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).maybeSingle(),
    ]);
    if (!team) throw new ApiError("チームが見つかりません", 404);
    if (team.owner_id !== userId && role?.role !== "admin") throw new ApiError("権限がありません", 403);
    return team;
}
