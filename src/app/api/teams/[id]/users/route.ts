import { z } from "zod";
import { requireBearerUser } from "@/server/api-auth";
import { ApiError, apiErrorResponse, readJson } from "@/server/api-errors";
import { createAdminClient } from "@/server/admin-client";
import { requireAdmin } from "@/server/permissions";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
    try {
        const caller = await requireBearerUser(request);
        const { id } = await params;
        const team = await requireAdmin(caller.id, id);
        const admin = createAdminClient();
        const { data: rows, error: adminsError } = await admin.from("team_admins")
            .select("user_id,role").eq("team_id", id).order("role");
        if (adminsError) throw new ApiError("利用者の権限を取得できませんでした", 500);

        const userIds = (rows ?? []).map(row => row.user_id);
        const { data: profiles, error: profilesError } = userIds.length > 0
            ? await admin.from("profiles").select("id,name,email").in("id", userIds)
            : { data: [], error: null };
        if (profilesError) throw new ApiError("利用者情報を取得できませんでした", 500);
        const profilesById = new Map((profiles ?? []).map(profile => [profile.id, profile]));

        const { data: owner } = await admin.from("profiles").select("id,name,email").eq("id", team.owner_id).maybeSingle();
        return Response.json({ users: [
            ...(owner ? [{ userId: owner.id, name: owner.name, email: owner.email, role: "owner" }] : []),
            ...(rows ?? []).filter(row => row.user_id !== team.owner_id).map(row => ({
                userId: row.user_id, role: row.role,
                name: profilesById.get(row.user_id)?.name,
                email: profilesById.get(row.user_id)?.email,
            })),
        ] });
    } catch (error) { return apiErrorResponse(error); }
}

export async function PATCH(request: Request, { params }: Context) {
    try {
        const caller = await requireBearerUser(request);
        const { id } = await params;
        const team = await requireAdmin(caller.id, id);
        const parsed = z.object({ userId: z.string().uuid(), role: z.enum(["admin", "manager", "coach", "general"]) })
            .safeParse(await readJson(request));
        if (!parsed.success) throw new ApiError("入力内容に誤りがあります", 422);
        if (parsed.data.userId === team.owner_id) throw new ApiError("オーナーの権限は変更できません", 422);
        const admin = createAdminClient();
        if (parsed.data.role === "general") {
            await admin.from("team_admins").delete().eq("team_id", id).eq("user_id", parsed.data.userId);
        } else {
            const { error } = await admin.from("team_admins").upsert({
                team_id: id, user_id: parsed.data.userId, role: parsed.data.role,
            }, { onConflict: "team_id,user_id" });
            if (error) throw new ApiError("権限を更新できませんでした", 500);
        }
        return Response.json({ success: true });
    } catch (error) { return apiErrorResponse(error); }
}
