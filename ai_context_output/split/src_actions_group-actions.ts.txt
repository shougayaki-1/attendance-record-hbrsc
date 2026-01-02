"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { Database } from "@/types/supabase";
import { format } from "date-fns";

// Admin Client Helper
function createAdminClient() {
    return createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false } }
    );
}

export type CsvGroupAssignmentData = {
    memberName: string;
    birthday: string; // ★追加
    groupName: string;
};

export type ActionResponse = {
    success?: boolean;
    error?: string;
    count?: number;
    errors?: string[];
};

// ... (upsertGroup, deleteGroup は変更なしのため省略) ...
export async function upsertGroup(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    const name = formData.get("name") as string;
    const parentId = formData.get("parentId") as string;
    const id = formData.get("id") as string;

    const targetGradOffsets = formData.getAll("targetGradOffsets").map(v => parseInt(v as string));

    const parentGroupId = (parentId === "none" || !parentId) ? null : parentId;

    const { error } = id
        ? await supabase.from("groups").update({
            name,
            parent_group_id: parentGroupId,
            target_grad_offsets: targetGradOffsets
        }).eq("id", id)
        : await supabase.from("groups").insert({
            team_id: teamId,
            name,
            parent_group_id: parentGroupId,
            target_grad_offsets: targetGradOffsets
        });

    if (error) return { error: error.message };

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function deleteGroup(id: string, teamId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { error } = await supabase.from("groups").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// 日付正規化ヘルパー (YYYY-MM-DD形式に統一)
function normalizeDate(dateStr: string | null): string {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "";
    return format(d, "yyyy-MM-dd");
}

// ★修正: メンバーをグループに一括追加 (名前 + 生年月日)
export async function bulkAssignGroups(teamId: string, rows: CsvGroupAssignmentData[]): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    // 1. チーム内の全メンバーと全グループを取得
    // メンバーは birthday も取得する
    const [membersRes, groupsRes] = await Promise.all([
        supabase.from("members").select("id, name, birthday").eq("team_id", teamId),
        supabase.from("groups").select("id, name").eq("team_id", teamId)
    ]);

    if (membersRes.error || groupsRes.error) {
        return { error: "データの取得に失敗しました" };
    }

    // メンバー照合用マップ作成: Key = "名前_YYYY-MM-DD"
    const memberMap = new Map<string, string>();

    membersRes.data.forEach(m => {
        const bday = normalizeDate(m.birthday);
        const key = `${m.name}_${bday}`;
        memberMap.set(key, m.id);
    });

    // グループマップ作成 & 重複チェック
    const groupMap = new Map<string, string>(); // Name -> ID
    const groupNames = new Set<string>();
    const duplicateGroupNames = new Set<string>();

    groupsRes.data.forEach(g => {
        if (groupNames.has(g.name)) {
            duplicateGroupNames.add(g.name);
        }
        groupNames.add(g.name);
        groupMap.set(g.name, g.id);
    });

    if (duplicateGroupNames.size > 0) {
        return {
            error: `チーム内に同名のグループが存在するため自動割り当てできません: ${Array.from(duplicateGroupNames).join(", ")}`
        };
    }

    const assignments = [];
    const errors: string[] = [];

    for (const row of rows) {
        // CSVデータの正規化
        const rowBday = normalizeDate(row.birthday);
        const memberKey = `${row.memberName}_${rowBday}`;

        const memberId = memberMap.get(memberKey);
        const groupId = groupMap.get(row.groupName);

        if (!memberId) {
            // 生年月日なしで名前だけで検索してみる（エラーメッセージの親切化のため）
            const existsByName = membersRes.data.some(m => m.name === row.memberName);
            if (existsByName) {
                errors.push(`メンバー「${row.memberName}」の生年月日(${row.birthday})が一致しません`);
            } else {
                errors.push(`メンバー「${row.memberName}」が見つかりません`);
            }
            continue;
        }

        if (!groupId) {
            errors.push(`グループ「${row.groupName}」が見つかりません`);
            continue;
        }

        assignments.push({
            group_id: groupId,
            member_id: memberId
        });
    }

    if (assignments.length === 0) {
        return { error: "追加可能なデータがありませんでした", errors };
    }

    // 2. 一括登録 (重複は無視 ignoreDuplicates: true)
    const { error } = await supabase
        .from("group_members")
        .upsert(assignments, { onConflict: 'group_id, member_id', ignoreDuplicates: true });

    if (error) {
        return { error: "登録中にエラーが発生しました: " + error.message, errors };
    }

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true, count: assignments.length, errors };
}