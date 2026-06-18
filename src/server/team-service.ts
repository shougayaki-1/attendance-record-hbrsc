import "server-only";

import { z } from "zod";
import { createTeamSchema } from "@/lib/schemas";
import { getCurrentFiscalYear } from "@/lib/grade-logic";
import { createAdminClient } from "@/server/admin-client";
import { ApiError } from "@/server/api-errors";

export type CreateTeamInput = z.infer<typeof createTeamSchema>;

// 設定更新で受け付ける項目（iOS からの JSON 用）。学年カスタム設定(grade_config)は対象外。
const teamConfigApiSchema = z.object({
    name: z.string().min(1, "チーム名を入力してください").max(50, "チーム名は50文字以内で入力してください"),
    abbreviation: z.string().max(10, "略称は10文字以内で入力してください").nullish(),
    eventTypeConfig: z.array(z.string()).nullish(),
    fiscalMonth: z.number().int().min(1).max(12),
    fiscalDay: z.number().int().min(1).max(31),
    fileRetentionDays: z.number().int().min(1).max(365),
    deadlineMessage: z.string().max(200, "メッセージは200文字以内で入力してください").nullish(),
});

/// 設定変更（チーム名・種別など）はオーナーまたは admin のみ（Web の updateTeamConfig と一致）。
async function requireTeamAdmin(userId: string, teamId: string) {
    const admin = createAdminClient();
    const [{ data: team }, { data: role }] = await Promise.all([
        admin.from("teams").select("owner_id").eq("id", teamId).maybeSingle(),
        admin.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).maybeSingle(),
    ]);
    if (!team) throw new ApiError("チームが見つかりません", 404);
    if (team.owner_id !== userId && role?.role !== "admin") {
        throw new ApiError("権限がありません", 403);
    }
}

/// 譲渡・削除はオーナーのみ。team 行（logo_url 込み）を返す。
async function requireTeamOwner(userId: string, teamId: string) {
    const admin = createAdminClient();
    const { data: team } = await admin
        .from("teams").select("owner_id, logo_url").eq("id", teamId).maybeSingle();
    if (!team) throw new ApiError("チームが見つかりません", 404);
    if (team.owner_id !== userId) throw new ApiError("オーナーのみ実行できます", 403);
    return team;
}

/// "https://.../images/<path>" から storage 上のパスを取り出す。
function storagePath(url: string | null | undefined): string | null {
    if (!url) return null;
    const match = url.match(/\/images\/(.+)$/);
    return match?.[1] ?? null;
}

export async function updateTeamConfigForUser(userId: string, teamId: string, input: unknown): Promise<void> {
    await requireTeamAdmin(userId, teamId);
    const parsed = teamConfigApiSchema.safeParse(input);
    if (!parsed.success) {
        throw new ApiError("入力内容に誤りがあります", 422,
            parsed.error.flatten().fieldErrors as Record<string, string[]>);
    }
    const data = parsed.data;
    const types = (data.eventTypeConfig ?? [])
        .map(t => t.trim()).filter(Boolean);

    const admin = createAdminClient();
    const { error } = await admin.from("teams").update({
        name: data.name,
        abbreviation: data.abbreviation || null,
        event_type_config: types.length ? types : null,
        fiscal_year_start_month: data.fiscalMonth,
        fiscal_year_start_day: data.fiscalDay,
        file_retention_days: data.fileRetentionDays,
        deadline_message: data.deadlineMessage || null,
    }).eq("id", teamId);
    if (error) throw new ApiError("設定の保存に失敗しました", 500);
}

export async function transferTeamOwnershipForUser(userId: string, teamId: string, input: unknown): Promise<void> {
    const newOwnerId = (input as { newOwnerId?: string })?.newOwnerId;
    if (!newOwnerId) throw new ApiError("譲渡先を指定してください", 422);
    await requireTeamOwner(userId, teamId);
    if (newOwnerId === userId) throw new ApiError("既にあなたがオーナーです", 422);

    const admin = createAdminClient();
    // 新オーナーの既存 admin 行を消し、owner_id を更新、旧オーナーを admin に降格（Web と同一）。
    await admin.from("team_admins").delete().eq("team_id", teamId).eq("user_id", newOwnerId);
    const { error } = await admin.from("teams").update({ owner_id: newOwnerId }).eq("id", teamId);
    if (error) throw new ApiError("譲渡に失敗しました", 500);
    await admin.from("team_admins")
        .upsert({ team_id: teamId, user_id: userId, role: "admin" }, { onConflict: "team_id, user_id" });
}

export async function deleteTeamForUser(userId: string, teamId: string): Promise<void> {
    const team = await requireTeamOwner(userId, teamId);
    const admin = createAdminClient();

    // 画像ストレージの掃除（ロゴ・メンバーアバター）。失敗しても削除は継続。
    try {
        const logoPath = storagePath(team.logo_url);
        if (logoPath) await admin.storage.from("images").remove([logoPath]);

        const { data: members } = await admin
            .from("members").select("avatar_url").eq("team_id", teamId).not("avatar_url", "is", null);
        const paths = (members ?? [])
            .map(m => storagePath(m.avatar_url)).filter((p): p is string => p !== null);
        if (paths.length) await admin.storage.from("images").remove(paths);
    } catch (e) {
        console.error("Team asset cleanup failed", e);
    }

    await admin.from("groups").delete().eq("team_id", teamId);
    const { error } = await admin.from("teams").delete().eq("id", teamId);
    if (error) throw new ApiError("削除に失敗しました", 500);
}

export type ArchivableMember = { id: string; name: string; graduation_year: number | null };

/// 現在の年度より前に卒業するメンバー（在籍中）を返す。owner/admin のみ。
export async function listArchivableMembers(userId: string, teamId: string): Promise<ArchivableMember[]> {
    await requireTeamAdmin(userId, teamId);
    const admin = createAdminClient();
    const { data: team } = await admin
        .from("teams").select("fiscal_year_start_month, fiscal_year_start_day").eq("id", teamId).maybeSingle();
    if (!team) throw new ApiError("チームが見つかりません", 404);
    const currentFY = getCurrentFiscalYear(team.fiscal_year_start_month ?? 4, team.fiscal_year_start_day ?? 1);

    const { data, error } = await admin
        .from("members")
        .select("id, name, graduation_year")
        .eq("team_id", teamId).eq("status", "active")
        .lt("graduation_year", currentFY)
        .order("graduation_year", { ascending: true });
    if (error) throw new ApiError("対象メンバーの取得に失敗しました", 500);
    return data ?? [];
}

/// 指定メンバーを一括アーカイブ。owner/admin のみ。
export async function archiveMembersForUser(userId: string, teamId: string, input: unknown): Promise<number> {
    await requireTeamAdmin(userId, teamId);
    const memberIds = (input as { memberIds?: string[] })?.memberIds ?? [];
    if (!Array.isArray(memberIds) || memberIds.length === 0) return 0;

    const admin = createAdminClient();
    const { error, count } = await admin
        .from("members")
        .update({ status: "archived" }, { count: "exact" })
        .in("id", memberIds).eq("team_id", teamId);
    if (error) throw new ApiError("アーカイブに失敗しました", 500);
    return count ?? memberIds.length;
}

export async function createTeamForUser(userId: string, input: unknown): Promise<string> {
    const parsed = createTeamSchema.safeParse(input);
    if (!parsed.success) {
        throw new ApiError(
            "入力内容に誤りがあります",
            422,
            parsed.error.flatten().fieldErrors as Record<string, string[]>
        );
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc("create_team_with_defaults", {
        p_owner_id: userId,
        p_name: parsed.data.name,
        p_category: parsed.data.category,
    });
    if (error || !data) {
        console.error("create_team_with_defaults failed", error);
        throw new ApiError("チーム作成に失敗しました", 500);
    }
    return data;
}
