"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// --- 既存の createFamily, claimMemberAction はそのまま ---

export async function createFamily() {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: family, error: familyError } = await supabase
        .from("families")
        .insert({
            name: "My Family",
            owner_id: user.id,
        })
        .select()
        .single();

    if (familyError) {
        console.error("Create Family Error:", familyError);
        throw new Error("家族グループの作成に失敗しました");
    }

    const { error: linkError } = await supabase
        .from("family_users")
        .insert({
            family_id: family.id,
            user_id: user.id,
        });

    if (linkError) {
        console.error("Link User Error:", linkError);
        throw new Error("ユーザーの紐付けに失敗しました");
    }

    revalidatePath("/");
    return family;
}

export async function claimMemberAction(formData: FormData) {
    const supabase = await createClient();

    const code = formData.get("code") as string;
    const birthMonth = parseInt(formData.get("birthMonth") as string);

    const formattedCode = code.toUpperCase().trim();

    const { error } = await supabase.rpc("claim_member", {
        p_claim_code: formattedCode,
        p_birth_month: birthMonth,
    });

    if (error) {
        console.error("Claim Error:", error);
        throw new Error("連携に失敗しました。コードまたは誕生月が間違っています。");
    }

    revalidatePath("/family");
}

// --- ▼ 修正箇所: 出欠更新処理 ---

// type定義はDBのEnum依存ですが、アプリ上では present/absent を主に使います
type AttendanceStatus = 'present' | 'absent' | 'late' | 'early_leave' | 'undecided';

export async function updateAttendance(
    eventId: string,
    memberId: string,
    status: string,
    note?: string // ★追加: 任意引数
) {
    const supabase = await createClient();

    // 更新データを作成
    const updateData: any = {
        event_id: eventId,
        member_id: memberId,
        status: status as AttendanceStatus,
        updated_at: new Date().toISOString(),
    };

    // noteが渡された場合のみ更新対象にする（undefinedなら既存の値を維持したい...が、Upsertだと上書きされる）
    // UI側で常に最新のnoteを送る仕様にします。
    if (note !== undefined) {
        updateData.note = note;
    }

    const { error } = await supabase
        .from("attendances")
        .upsert(
            updateData,
            {
                onConflict: 'event_id, member_id',
            }
        );

    if (error) {
        console.error("Update Attendance Error:", error);
        throw new Error("出欠の更新に失敗しました");
    }

    revalidatePath("/family");
    revalidatePath(`/teams`);
    // 詳細ページも更新
    revalidatePath(`/events/${eventId}`);
}