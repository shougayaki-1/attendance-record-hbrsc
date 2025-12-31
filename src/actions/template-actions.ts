"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

// --- イベントテンプレート ---
export async function upsertEventTemplate(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const teamId = formData.get("teamId") as string;

    const targetWeekdayRaw = formData.get("target_weekday");
    const targetWeekday = (targetWeekdayRaw && targetWeekdayRaw !== "none")
        ? parseInt(targetWeekdayRaw as string)
        : null;

    const data = {
        team_id: teamId,
        name: formData.get("name") as string,
        title: formData.get("title") as string,
        event_type: formData.get("event_type") as string,
        start_time: (formData.get("start_time") as string) || null,
        end_time: (formData.get("end_time") as string) || null,
        location: (formData.get("location") as string) || null,
        description: (formData.get("description") as string) || null,
        target_weekday: targetWeekday,
    };

    const { error } = id
        ? await supabase.from("event_templates").update(data).eq("id", id)
        : await supabase.from("event_templates").insert(data);

    if (error) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    return { success: true };
}

export async function deleteEventTemplate(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("event_templates").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    return { success: true };
}

// --- 場所テンプレート ---
export async function upsertLocationTemplate(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const teamId = formData.get("teamId") as string;
    const data = {
        team_id: teamId,
        name: formData.get("name") as string,
        url: (formData.get("url") as string) || null,
    };

    const { error } = id
        ? await supabase.from("location_templates").update(data).eq("id", id)
        : await supabase.from("location_templates").insert(data);

    if (error) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    return { success: true };
}

export async function deleteLocationTemplate(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("location_templates").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    return { success: true };
}

// --- 定型文テンプレート ---
export async function upsertDescriptionTemplate(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const teamId = formData.get("teamId") as string;
    const data = {
        team_id: teamId,
        title: formData.get("title") as string,
        content: formData.get("content") as string,
    };

    const { error } = id
        ? await supabase.from("description_templates").update(data).eq("id", id)
        : await supabase.from("description_templates").insert(data);

    if (error) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    return { success: true };
}

export async function deleteDescriptionTemplate(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("description_templates").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    return { success: true };
}

// --- チーム設定 ---
export async function updateTeamConfig(formData: FormData) {
    const supabase = await createClient();
    const teamId = formData.get("teamId") as string;
    const name = formData.get("name") as string;
    const typesText = formData.get("event_type_config") as string;
    const types = typesText.split("\n").map(t => t.trim()).filter(Boolean);
    const logoUrl = formData.get("logo_url") as string;

    const { error } = await supabase
        .from("teams")
        .update({
            name: name,
            event_type_config: types,
            logo_url: logoUrl || null
        })
        .eq("id", teamId);

    if (error) {
        console.error("Config Update Error:", error);
        return { error: "設定の保存に失敗しました" };
    }

    revalidatePath(`/teams/${teamId}/settings`);
    revalidatePath(`/teams/${teamId}`, 'layout');
    return { success: true };
}

// --- お知らせテンプレート ---
export async function upsertAnnouncementTemplate(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const teamId = formData.get("teamId") as string;
    const data = {
        team_id: teamId,
        title: formData.get("title") as string,
        content: formData.get("content") as string,
    };

    const { error } = id
        ? await supabase.from("announcement_templates").update(data).eq("id", id)
        : await supabase.from("announcement_templates").insert(data);

    if (error) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/settings`);
    return { success: true };
}

export async function deleteAnnouncementTemplate(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("announcement_templates").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    return { success: true };
}