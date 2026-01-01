"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear, getCurrentFiscalYear } from "@/lib/grade-logic";
import { memberSchema } from "@/lib/schemas";

async function checkAdminRole(supabase: any, teamId: string, userId: string) {
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return true;
    const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).single();
    return admin && admin.role === 'admin';
}

export async function addMember(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;

    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { data: team } = await supabase.from("teams").select("fiscal_year_start_month, fiscal_year_start_day").eq("id", teamId).single();

    const gradeOffsetStr = formData.get("gradeOffset");
    let gradeOffset = undefined;
    if (gradeOffsetStr !== null && gradeOffsetStr !== "") {
        gradeOffset = parseInt(gradeOffsetStr as string);
    }

    const validatedFields = memberSchema.safeParse({
        teamId: teamId,
        name: formData.get("name"),
        birthMonth: parseInt(formData.get("birthMonth") as string),
        gradeOffset: gradeOffset,
    });

    if (!validatedFields.success) return { error: validatedFields.error.issues[0].message };

    let graduationYear: number | null = null;
    if (validatedFields.data.gradeOffset !== undefined) {
        graduationYear = calculateGraduationYear(
            validatedFields.data.gradeOffset,
            team?.fiscal_year_start_month || 4,
            team?.fiscal_year_start_day || 1
        );
    }

    // ★修正: Claim Code衝突時のリトライロジック
    let retryCount = 0;
    const maxRetries = 3;
    let lastError = null;

    while (retryCount < maxRetries) {
        const claimCode = Math.random().toString(36).substring(2, 8).toUpperCase();

        const { error } = await supabase.from("members").insert({
            team_id: teamId,
            name: validatedFields.data.name,
            birth_month: validatedFields.data.birthMonth,
            graduation_year: graduationYear,
            claim_code: claimCode,
        });

        if (!error) {
            revalidatePath(`/teams/${teamId}/members`);
            revalidatePath(`/teams/${teamId}/dashboard`);
            return { success: true };
        }

        if (error.code === '23505') { // Unique violation
            retryCount++;
            lastError = error;
            continue;
        } else {
            console.error("Member Insert Error:", error);
            return { error: "登録に失敗しました: " + error.message };
        }
    }

    console.error("Failed to generate unique claim code", lastError);
    return { error: "登録に失敗しました。もう一度お試しください。" };
}

export async function archiveGraduatedMembers(teamId: string): Promise<{ success?: boolean; error?: string; count?: number }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).single();
    if (!team) return { error: "チームが見つかりません" };

    const currentFY = getCurrentFiscalYear(team.fiscal_year_start_month, team.fiscal_year_start_day);

    const { data: targets, error: fetchError } = await supabase
        .from("members")
        .select("id")
        .eq("team_id", teamId)
        .eq("status", "active")
        .lt("graduation_year", currentFY);

    if (fetchError) return { error: "対象の取得に失敗しました" };
    if (!targets || targets.length === 0) return { success: true, count: 0 };

    const { error: updateError } = await supabase
        .from("members")
        .update({ status: "archived" })
        .in("id", targets.map(t => t.id));

    if (updateError) return { error: "アーカイブ処理に失敗しました" };

    revalidatePath(`/teams/${teamId}/members`);
    revalidatePath(`/teams/${teamId}/dashboard`);
    return { success: true, count: targets.length };
}