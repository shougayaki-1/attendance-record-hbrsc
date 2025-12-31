"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

// ヘルパー: 管理権限チェック (Manager以上)
async function checkManagerRole(supabase: any, teamId: string, userId: string) {
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return true;
    const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).single();
    return admin && ['admin', 'manager'].includes(admin.role);
}

// ヘルパー: 上位権限チェック (Admin以上)
async function checkAdminRole(supabase: any, teamId: string, userId: string) {
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return true;
    const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).single();
    return admin && admin.role === 'admin';
}

export async function upsertEventTemplate(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    if (!(await checkManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const id = formData.get("id") as string;
    const data = {
        team_id: teamId,
        name: formData.get("name") as string,
        title: formData.get("title") as string,
        start_time: (formData.get("start_time") as string) || null,
        end_time: (formData.get("end_time") as string) || null,
        location: (formData.get("location") as string) || null,
    };
    const { error } = id ? await supabase.from("event_templates").update(data).eq("id", id) : await supabase.from("event_templates").insert(data);
    if (error) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    return { success: true };
}

export async function deleteEventTemplate(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: tpl } = await supabase.from("event_templates").select("team_id").eq("id", id).single();
    if (!tpl) return { error: "見つかりません" };

    if (!(await checkManagerRole(supabase, tpl.team_id, user.id))) return { error: "権限がありません" };

    const { error } = await supabase.from("event_templates").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    return { success: true };
}

export async function upsertLocationTemplate(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    if (!(await checkManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const id = formData.get("id") as string;
    const data = { team_id: teamId, name: formData.get("name") as string, url: (formData.get("url") as string) || null };
    const { error } = id ? await supabase.from("location_templates").update(data).eq("id", id) : await supabase.from("location_templates").insert(data);
    if (error) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    return { success: true };
}

export async function deleteLocationTemplate(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: tpl } = await supabase.from("location_templates").select("team_id").eq("id", id).single();
    if (!tpl) return { error: "見つかりません" };
    if (!(await checkManagerRole(supabase, tpl.team_id, user.id))) return { error: "権限がありません" };

    const { error } = await supabase.from("location_templates").delete().eq("id", id);
    return error ? { error: "失敗" } : { success: true };
}

export async function upsertDescriptionTemplate(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    if (!(await checkManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const id = formData.get("id") as string;
    const data = { team_id: teamId, title: formData.get("title") as string, content: formData.get("content") as string };
    const { error } = id ? await supabase.from("description_templates").update(data).eq("id", id) : await supabase.from("description_templates").insert(data);
    if (error) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    return { success: true };
}

export async function deleteDescriptionTemplate(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: tpl } = await supabase.from("description_templates").select("team_id").eq("id", id).single();
    if (!tpl) return { error: "見つかりません" };
    if (!(await checkManagerRole(supabase, tpl.team_id, user.id))) return { error: "権限がありません" };

    const { error } = await supabase.from("description_templates").delete().eq("id", id);
    return error ? { error: "失敗" } : { success: true };
}

export async function updateTeamConfig(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    // ★セキュリティチェック (Admin以上)
    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const name = formData.get("name") as string;
    const typesText = formData.get("event_type_config") as string;
    const types = typesText ? typesText.split("\n").map(t => t.trim()).filter(Boolean) : null;
    const logoUrl = formData.get("logo_url") as string;

    const fiscalMonth = parseInt(formData.get("fiscal_year_start_month") as string) || 4;
    const fiscalDay = parseInt(formData.get("fiscal_year_start_day") as string) || 1;

    // ★修正: event_type_config を保存データに追加
    const { error } = await supabase
        .from("teams")
        .update({
            name: name,
            event_type_config: types,
            logo_url: logoUrl || null,
            fiscal_year_start_month: fiscalMonth,
            fiscal_year_start_day: fiscalDay
        })
        .eq("id", teamId);

    if (error) return { error: "設定の保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    revalidatePath(`/teams/${teamId}`, 'layout');
    return { success: true };
}

export async function upsertAnnouncementTemplate(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    if (!(await checkManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const id = formData.get("id") as string;
    const data = { team_id: teamId, title: formData.get("title") as string, content: formData.get("content") as string };
    const { error } = id ? await supabase.from("announcement_templates").update(data).eq("id", id) : await supabase.from("announcement_templates").insert(data);
    if (error) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    return { success: true };
}

export async function deleteAnnouncementTemplate(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: tpl } = await supabase.from("announcement_templates").select("team_id").eq("id", id).single();
    if (!tpl) return { error: "見つかりません" };
    if (!(await checkManagerRole(supabase, tpl.team_id, user.id))) return { error: "権限がありません" };

    const { error } = await supabase.from("announcement_templates").delete().eq("id", id);
    return error ? { error: "失敗" } : { success: true };
}