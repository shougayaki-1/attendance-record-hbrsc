"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

// グループ作成・更新
export async function upsertGroup(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const teamId = formData.get("teamId") as string;

    const data = {
        team_id: teamId,
        name: formData.get("name") as string,
        parent_group_id: (formData.get("parentId") === "none" || !formData.get("parentId"))
            ? null
            : (formData.get("parentId") as string),
    };

    const { error } = id
        ? await supabase.from("groups").update(data).eq("id", id)
        : await supabase.from("groups").insert(data);

    if (error) throw new Error("グループの保存に失敗しました");
    revalidatePath("/admin/groups");
}

// グループ削除
export async function deleteGroup(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("groups").delete().eq("id", id);
    if (error) throw new Error("削除に失敗しました");
    revalidatePath("/admin/groups");
}

// メンバーをグループに追加/解除
export async function toggleGroupMember(groupId: string, memberId: string, isAdding: boolean) {
    const supabase = await createClient();

    if (isAdding) {
        await supabase.from("group_members").insert({ group_id: groupId, member_id: memberId });
    } else {
        await supabase.from("group_members").delete().eq("group_id", groupId).eq("member_id", memberId);
    }
    revalidatePath("/admin/groups");
}