"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";

// メンバー追加
export async function addMember(formData: FormData) {
    const supabase = await createClient();

    const teamId = formData.get("teamId") as string;
    const name = formData.get("name") as string;
    const birthMonth = parseInt(formData.get("birthMonth") as string);

    // 学年計算
    const gradeOffsetStr = formData.get("gradeOffset");
    let graduationYear: number | null = null;
    if (gradeOffsetStr !== null && gradeOffsetStr !== "") {
        graduationYear = calculateGraduationYear(parseInt(gradeOffsetStr as string));
    }

    // 連携コード生成
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let claimCode = "";
    for (let i = 0; i < 6; i++) {
        claimCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const { error } = await supabase.from("members").insert({
        team_id: teamId,
        name,
        birth_month: birthMonth,
        graduation_year: graduationYear,
        claim_code: claimCode,
    });

    if (error) {
        console.error("Add Member Error:", error);
        throw new Error("メンバーの追加に失敗しました");
    }

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/teams/${teamId}/members`);
}