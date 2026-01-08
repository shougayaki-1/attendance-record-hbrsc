"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { teamConfigSchema, createTeamSchema } from "@/lib/schemas";
import { ROLES } from "@/lib/constants";
import { redirect } from "next/navigation";
import { Database } from "@/types/supabase";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    teamId?: string;
};

// チーム作成
export async function createTeam(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const rawData = {
        name: formData.get("name"),
        category: formData.get("category"),
    };

    const validated = createTeamSchema.safeParse(rawData);

    if (!validated.success) {
        return {
            error: "入力内容に誤りがあります",
            fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]>
        };
    }

    const { name, category } = validated.data;

    const { data: team, error } = await supabase
        .from("teams")
        .insert({
            name,
            category,
            owner_id: user.id,
            fiscal_year_start_month: 4,
            fiscal_year_start_day: 1
        })
        .select()
        .single();

    if (error) {
        console.error("Create Team Error:", error);
        return { error: "チーム作成に失敗しました" };
    }

    // デフォルトグループ（選手、スタッフ）の作成
    await supabase.from("groups").insert([
        { team_id: team.id, name: "選手" },
        { team_id: team.id, name: "スタッフ" }
    ]);

    revalidatePath("/");
    return { success: true, teamId: team.id };
}

// チーム設定更新
export async function updateTeamConfig(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const rawData = {
        teamId: formData.get("teamId"),
        name: formData.get("name"),
        eventTypeConfig: formData.get("event_type_config"),
        logoUrl: formData.get("logo_url"),
        fiscalMonth: parseInt(formData.get("fiscal_year_start_month") as string),
        fiscalDay: parseInt(formData.get("fiscal_year_start_day") as string),
        gradeConfig: formData.get("grade_config"),
        // ★追加: 拡張フィールド
        abbreviation: formData.get("abbreviation"),
        fileRetentionDays: parseInt(formData.get("file_retention_days") as string),
        deadlineMessage: formData.get("deadline_message"),
    };

    const validated = teamConfigSchema.safeParse(rawData);
    if (!validated.success) {
        return {
            error: "入力内容に誤りがあります",
            fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]>
        };
    }

    const {
        teamId, name, eventTypeConfig, logoUrl, fiscalMonth, fiscalDay, gradeConfig,
        abbreviation, fileRetentionDays, deadlineMessage
    } = validated.data;

    // 基準年齢の取得
    const baseGraduationAge = formData.get("base_graduation_age")
        ? parseInt(formData.get("base_graduation_age") as string)
        : 12;

    // 権限チェック
    const { data: team } = await supabase.from("teams").select("owner_id, logo_url").eq("id", teamId).single();
    if (!team) return { error: "チームが見つかりません" };

    let hasPermission = team.owner_id === user.id;
    if (!hasPermission) {
        const { data: admin } = await supabase
            .from("team_admins")
            .select("role")
            .eq("team_id", teamId)
            .eq("user_id", user.id)
            .single();
        if (admin && admin.role === ROLES.ADMIN) hasPermission = true;
    }

    if (!hasPermission) return { error: "権限がありません" };

    const types = eventTypeConfig
        ? eventTypeConfig.split("\n").map(t => t.trim()).filter(Boolean)
        : null;

    const gradeConfigJson = gradeConfig ? JSON.parse(gradeConfig) : null;

    const { error } = await supabase
        .from("teams")
        .update({
            name: name,
            event_type_config: types,
            logo_url: logoUrl || null,
            fiscal_year_start_month: fiscalMonth,
            fiscal_year_start_day: fiscalDay,
            grade_config: gradeConfigJson,
            base_graduation_age: baseGraduationAge,
            // ★追加: 更新フィールド
            abbreviation: abbreviation || null,
            file_retention_days: fileRetentionDays,
            deadline_message: deadlineMessage || null,
        })
        .eq("id", teamId);

    if (error) return { error: "設定の保存に失敗しました" };

    // 古いロゴの削除処理
    if (team.logo_url && team.logo_url !== logoUrl) {
        try {
            const match = team.logo_url.match(/\/images\/(.+)$/);
            const path = match ? match[1] : null;
            if (path) await supabase.storage.from("images").remove([path]);
        } catch (e) {
            console.error("Old logo deletion failed", e);
        }
    }

    revalidatePath(`/teams/${teamId}/settings`);
    revalidatePath(`/teams/${teamId}`, 'layout');
    return { success: true };
}

// チーム削除 (オーナーのみ)
export async function deleteTeam(teamId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const { data: team } = await supabase.from("teams").select("owner_id, logo_url").eq("id", teamId).single();

    if (!team || team.owner_id !== user.id) {
        return { error: "削除権限がありません（オーナーのみ実行可能です）。" };
    }

    try {
        if (team.logo_url) {
            const match = team.logo_url.match(/\/images\/(.+)$/);
            if (match && match[1]) await supabase.storage.from("images").remove([match[1]]);
        }

        const { data: members } = await supabase
            .from("members")
            .select("avatar_url")
            .eq("team_id", teamId)
            .not("avatar_url", "is", null);

        if (members && members.length > 0) {
            const pathsToRemove = members
                .map(m => {
                    const match = m.avatar_url?.match(/\/images\/(.+)$/);
                    return match ? match[1] : null;
                })
                .filter((p): p is string => p !== null);

            if (pathsToRemove.length > 0) {
                await supabase.storage.from("images").remove(pathsToRemove);
            }
        }

        await supabase.from("groups").delete().eq("team_id", teamId);

        const { error } = await supabase.from("teams").delete().eq("id", teamId);
        if (error) throw error;

        revalidatePath("/");
        return { success: true };
    } catch (error: any) {
        return { error: "削除に失敗しました: " + error.message };
    }
}

// チーム譲渡 (オーナーのみ)
export async function transferTeamOwnership(teamId: string, newOwnerId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id !== user.id) return { error: "譲渡権限がありません。" };

    if (user.id === newOwnerId) return { error: "既にあなたがオーナーです。" };

    // 新オーナーの既存権限を削除
    await supabase.from("team_admins").delete().eq("team_id", teamId).eq("user_id", newOwnerId);

    // 譲渡実行
    const { error: transferError } = await supabase
        .from("teams")
        .update({ owner_id: newOwnerId } as Database['public']['Tables']['teams']['Update'])
        .eq("id", teamId);

    if (transferError) return { error: "譲渡に失敗しました。" };

    // 旧オーナーを管理者(Admin)として残す
    await supabase
        .from("team_admins")
        .upsert({ team_id: teamId, user_id: user.id, role: ROLES.ADMIN }, { onConflict: 'team_id, user_id' });

    revalidatePath(`/teams/${teamId}/settings`);
    revalidatePath(`/teams/${teamId}`, 'layout');
    revalidatePath("/");

    return { success: true };
}