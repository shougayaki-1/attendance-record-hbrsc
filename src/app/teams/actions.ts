"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";

// 1. チーム作成
export async function createTeam(formData: FormData) {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        redirect("/login");
    }

    const name = formData.get("name") as string;
    const category = formData.get("category") as "school" | "general";

    const { data: team, error } = await supabase
        .from("teams")
        .insert({
            name,
            category,
            owner_id: user.id,
        })
        .select()
        .single();

    if (error) {
        console.error("Create Team Error:", error);
        throw new Error("チーム作成に失敗しました");
    }

    revalidatePath("/");
    redirect(`/teams/${team.id}`);
}

// 6桁のランダムな英数字を生成するヘルパー関数
function generateClaimCode(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// 2. メンバー追加
export async function addMember(formData: FormData) {
    const supabase = await createClient();

    const teamId = formData.get("teamId") as string;
    const name = formData.get("name") as string;
    const birthMonth = parseInt(formData.get("birthMonth") as string);

    // 学年オフセットの取得と計算
    const gradeOffsetStr = formData.get("gradeOffset");
    let graduationYear: number | null = null;

    if (gradeOffsetStr !== null && gradeOffsetStr !== "") {
        graduationYear = calculateGraduationYear(parseInt(gradeOffsetStr as string));
    }

    const claimCode = generateClaimCode();

    const { error } = await supabase.from("members").insert({
        team_id: teamId,
        name,
        birth_month: birthMonth,
        claim_code: claimCode,
        graduation_year: graduationYear,
    });

    if (error) {
        console.error("Add Member Error:", error);
        throw new Error("メンバーの追加に失敗しました");
    }

    revalidatePath(`/teams/${teamId}`);
}

// createEvent関数を更新
export async function createEvent(formData: FormData) {
    const supabase = await createClient();

    const teamId = formData.get("teamId") as string;
    const title = formData.get("title") as string;
    const location = formData.get("location") as string;
    const locationUrl = formData.get("locationUrl") as string; // 追加
    const description = formData.get("description") as string;
    const eventType = formData.get("eventType") as string; // 追加
    const startAt = formData.get("startAt") as string;
    const endAt = formData.get("endAt") as string; // 追加

    // 学年処理 (既存ロジック)
    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    let targetGradYears: number[] | null = null;
    if (gradeOffsets.length > 0) {
        targetGradYears = gradeOffsets.map(offset => calculateGraduationYear(offset));
    }

    const { data, error } = await supabase.from("events").insert({
        team_id: teamId,
        title,
        event_type: eventType,
        start_at: startAt,
        end_at: endAt || null,
        location,
        location_url: locationUrl || null,
        description,
        target_grad_years: targetGradYears,
    })
        .select() // ★追加: 作成したデータのIDを取得するため
        .single();

    if (error) {
        console.error("Create Event Error:", error);
        throw new Error("イベント作成に失敗しました");
    }

    revalidatePath(`/teams/${teamId}`);
    redirect(`/events/${data.id}`);
}