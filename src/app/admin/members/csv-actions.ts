"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";
import { createMemberInvite } from "./invite-actions";

type CsvMemberData = {
    name: string;
    birthday: string; // YYYY-MM-DD
    parentEmail?: string;
};

type ImportResult = {
    success: boolean;
    message?: string;
    invites?: { email: string; url: string; names: string[] }[];
};

function generateClaimCode(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

export async function bulkInsertMembers(teamId: string, members: CsvMemberData[], origin: string): Promise<ImportResult> {
    const supabase = await createClient();

    // ★修正: チームの設定(基準年齢、開始月)を取得
    const { data: team } = await supabase
        .from("teams")
        .select("base_graduation_age, fiscal_year_start_month")
        .eq("id", teamId)
        .single();

    const baseAge = team?.base_graduation_age || 12;
    const startMonth = team?.fiscal_year_start_month || 4;

    // 1. メンバーデータの整形
    const insertData = members.map(m => {
        const dob = new Date(m.birthday);
        const birthMonth = dob.getMonth() + 1;

        // ★修正: 設定値を使って卒業年度を計算
        const graduationYear = calculateGraduationYearFromDob(m.birthday, baseAge, startMonth);

        return {
            team_id: teamId,
            name: m.name,
            birth_month: birthMonth,
            graduation_year: graduationYear,
            claim_code: generateClaimCode(),
        };
    });

    const { data: insertedMembers, error } = await supabase
        .from("members")
        .insert(insertData)
        .select("id, name");

    if (error || !insertedMembers) {
        console.error("Bulk Insert Error:", error);
        return { success: false, message: "データベースへの登録に失敗しました。" };
    }

    // 2. 招待リンクの自動生成
    const emailGroups: Record<string, { ids: string[]; names: string[] }> = {};

    members.forEach((m, index) => {
        if (m.parentEmail) {
            const email = m.parentEmail.trim();
            if (!emailGroups[email]) {
                emailGroups[email] = { ids: [], names: [] };
            }
            if (insertedMembers[index]) {
                emailGroups[email].ids.push(insertedMembers[index].id);
                emailGroups[email].names.push(insertedMembers[index].name);
            }
        }
    });

    const invites = [];

    for (const [email, group] of Object.entries(emailGroups)) {
        try {
            const token = await createMemberInvite(teamId, group.ids);
            const url = `${origin}/invite/member/${token}`;

            invites.push({
                email: email,
                url: url,
                names: group.names
            });
        } catch (e) {
            console.error(`Failed to create invite for ${email}`, e);
        }
    }

    revalidatePath("/admin/members");

    return { success: true, invites };
}