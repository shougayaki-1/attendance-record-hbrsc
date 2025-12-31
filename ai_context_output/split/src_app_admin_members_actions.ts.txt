"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

// メンバー削除
export async function deleteMember(memberId: string) {
    const supabase = await createClient();

    // 権限チェックはRLSで弾かれますが、念のため
    const { error } = await supabase
        .from("members")
        .delete()
        .eq("id", memberId);

    if (error) {
        console.error("Delete Member Error:", error);
        throw new Error("メンバーの削除に失敗しました");
    }

    revalidatePath("/admin/members");
    revalidatePath("/");
}

// 連携解除 (家族との紐付けをリセット)
// ※間違って連携してしまった場合などに使用
export async function unlinkMember(memberId: string) {
    const supabase = await createClient();

    const { error } = await supabase
        .from("members")
        .update({ family_id: null })
        .eq("id", memberId);

    if (error) {
        console.error("Unlink Member Error:", error);
        throw new Error("連携解除に失敗しました");
    }

    revalidatePath("/admin/members");
    revalidatePath("/");
}

// ... (既存のimport)
import { calculateGraduationYear } from "@/lib/grade-logic"; // 学年計算用

// ... (既存の関数)

// メンバー情報更新
export async function updateMember(formData: FormData) {
    const supabase = await createClient();

    const id = formData.get("id") as string;
    const name = formData.get("name") as string;
    const birthMonth = parseInt(formData.get("birthMonth") as string);
    const avatarUrl = formData.get("avatar_url") as string; // ★追加

    const gradeOffsetStr = formData.get("gradeOffset");
    let graduationYear: number | null = null;
    if (gradeOffsetStr !== null && gradeOffsetStr !== "") {
        graduationYear = calculateGraduationYear(parseInt(gradeOffsetStr as string));
    } else {
        graduationYear = null;
    }

    const updateData: any = {
        name,
        birth_month: birthMonth,
        avatar_url: avatarUrl || null // ★追加
    };

    if (gradeOffsetStr !== null) {
        updateData.graduation_year = graduationYear;
    }

    const { error } = await supabase
        .from("members")
        .update(updateData)
        .eq("id", id);

    if (error) {
        console.error("Update Member Error:", error);
        throw new Error("更新に失敗しました");
    }

    revalidatePath("/admin/members");
}