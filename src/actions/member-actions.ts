"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { memberSchema } from "@/lib/schemas";

export async function addMember(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();

    // 学年オフセット処理
    const gradeOffsetStr = formData.get("gradeOffset");
    let gradeOffset = undefined;
    if (gradeOffsetStr !== null && gradeOffsetStr !== "") {
        gradeOffset = parseInt(gradeOffsetStr as string);
    }

    // 1. バリデーション
    const validatedFields = memberSchema.safeParse({
        teamId: formData.get("teamId"),
        name: formData.get("name"),
        birthMonth: parseInt(formData.get("birthMonth") as string),
        gradeOffset: gradeOffset,
    });

    if (!validatedFields.success) {
        return { error: validatedFields.error.issues[0].message };
    }

    const data = validatedFields.data;

    // 卒業年度計算
    let graduationYear: number | null = null;
    if (data.gradeOffset !== undefined) {
        graduationYear = calculateGraduationYear(data.gradeOffset);
    }

    // 連携コード生成
    const claimCode = Math.random().toString(36).substring(2, 8).toUpperCase();

    const { error } = await supabase.from("members").insert({
        team_id: data.teamId,
        name: data.name,
        birth_month: data.birthMonth,
        graduation_year: graduationYear,
        claim_code: claimCode,
    });

    if (error) {
        console.error("Add Member Error:", error);
        return { error: "メンバーの追加に失敗しました" };
    }

    revalidatePath(`/teams/${data.teamId}`);
    revalidatePath(`/teams/${data.teamId}/members`);
    return { success: true };
}