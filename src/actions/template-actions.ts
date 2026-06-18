"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { templateSchema } from "@/lib/schemas";
import { requireManagerRole } from "@/lib/auth-check";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
};

// 共通バリデーションロジック
async function validateTemplateRequest(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { error: "Unauthorized", user: null, data: null, supabase };

    const rawData = {
        teamId: formData.get("teamId"),
        name: formData.get("name"),
        title: formData.get("title"),
        content: formData.get("content"),
        description: formData.get("description"),
        url: formData.get("url"),
        startTime: formData.get("start_time"),
        endTime: formData.get("end_time"),
        location: formData.get("location"),
        targetWeekday: formData.get("target_weekday"),
        address: formData.get("address"),
        latitude: formData.get("latitude"),
        longitude: formData.get("longitude"),
    };

    const validated = templateSchema.safeParse(rawData);
    if (!validated.success) {
        return {
            error: "入力内容に誤りがあります",
            fieldErrors: validated.error.flatten().fieldErrors,
            user: null,
            data: null,
            supabase
        };
    }

    const data = validated.data;
    if (!(await requireManagerRole(supabase, data.teamId!, user.id))) {
        return { error: "権限がありません", user: null, data: null, supabase };
    }

    return { error: null, user, data, supabase };
}

// --- イベントテンプレート ---
export async function upsertEventTemplate(formData: FormData): Promise<ActionResponse> {
    const { error, fieldErrors, data, supabase } = await validateTemplateRequest(formData);
    if (error) return { error, fieldErrors };
    if (!data || !supabase) return { error: "Unexpected error" };

    const id = formData.get("id") as string;

    // ★修正: "-1" が来た場合は null に変換して保存する
    const targetWeekday = (data.targetWeekday && data.targetWeekday !== "-1")
        ? parseInt(data.targetWeekday)
        : null;

    const dbData = {
        team_id: data.teamId!,
        name: data.name!,
        title: data.title!,
        start_time: data.startTime || null,
        end_time: data.endTime || null,
        location: data.location || null,
        location_address: data.address || null,
        location_latitude: data.latitude ?? null,
        location_longitude: data.longitude ?? null,
        description: data.description || null,
        target_weekday: targetWeekday,
    };

    const query = supabase.from("event_templates");
    const { error: dbError } = id
        ? await query.update(dbData).eq("id", id)
        : await query.insert(dbData);

    if (dbError) return { error: "保存に失敗しました: " + dbError.message };
    revalidatePath(`/teams/${data.teamId}/settings`);
    return { success: true };
}

// --- 場所テンプレート ---
export async function upsertLocationTemplate(formData: FormData): Promise<ActionResponse> {
    const { error, fieldErrors, data, supabase } = await validateTemplateRequest(formData);
    if (error) return { error, fieldErrors };
    if (!data || !supabase) return { error: "Unexpected error" };

    const id = formData.get("id") as string;
    const dbData = {
        team_id: data.teamId!,
        name: data.name!,
        url: data.url || null,
        address: data.address || null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
    };

    const query = supabase.from("location_templates");
    const { error: dbError } = id
        ? await query.update(dbData).eq("id", id)
        : await query.insert(dbData);

    if (dbError) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${data.teamId}/settings`);
    return { success: true };
}

// --- 詳細テンプレート ---
export async function upsertDescriptionTemplate(formData: FormData): Promise<ActionResponse> {
    const { error, fieldErrors, data, supabase } = await validateTemplateRequest(formData);
    if (error) return { error, fieldErrors };
    if (!data || !supabase) return { error: "Unexpected error" };

    const id = formData.get("id") as string;
    const dbData = {
        team_id: data.teamId!,
        title: data.title!,
        content: data.content!,
    };

    const query = supabase.from("description_templates");
    const { error: dbError } = id
        ? await query.update(dbData).eq("id", id)
        : await query.insert(dbData);

    if (dbError) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${data.teamId}/settings`);
    return { success: true };
}

// --- お知らせテンプレート ---
export async function upsertAnnouncementTemplate(formData: FormData): Promise<ActionResponse> {
    const { error, fieldErrors, data, supabase } = await validateTemplateRequest(formData);
    if (error) return { error, fieldErrors };
    if (!data || !supabase) return { error: "Unexpected error" };

    const id = formData.get("id") as string;
    const dbData = {
        team_id: data.teamId!,
        title: data.title!,
        content: data.content!,
    };

    const query = supabase.from("announcement_templates");
    const { error: dbError } = id
        ? await query.update(dbData).eq("id", id)
        : await query.insert(dbData);

    if (dbError) return { error: "保存に失敗しました" };
    revalidatePath(`/teams/${data.teamId}/settings`);
    return { success: true };
}

// --- 削除系アクション ---
export async function deleteEventTemplate(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: tpl } = await supabase.from("event_templates").select("team_id").eq("id", id).single();
    if (!tpl) return { error: "見つかりません" };
    if (!(await requireManagerRole(supabase, tpl.team_id, user.id))) return { error: "権限がありません" };

    await supabase.from("event_templates").delete().eq("id", id);
    return { success: true };
}

export async function deleteLocationTemplate(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: tpl } = await supabase.from("location_templates").select("team_id").eq("id", id).single();
    if (!tpl) return { error: "見つかりません" };
    if (!(await requireManagerRole(supabase, tpl.team_id, user.id))) return { error: "権限がありません" };

    await supabase.from("location_templates").delete().eq("id", id);
    return { success: true };
}

export async function deleteDescriptionTemplate(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: tpl } = await supabase.from("description_templates").select("team_id").eq("id", id).single();
    if (!tpl) return { error: "見つかりません" };
    if (!(await requireManagerRole(supabase, tpl.team_id, user.id))) return { error: "権限がありません" };

    await supabase.from("description_templates").delete().eq("id", id);
    return { success: true };
}

export async function deleteAnnouncementTemplate(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: tpl } = await supabase.from("announcement_templates").select("team_id").eq("id", id).single();
    if (!tpl) return { error: "見つかりません" };
    if (!(await requireManagerRole(supabase, tpl.team_id, user.id))) return { error: "権限がありません" };

    await supabase.from("announcement_templates").delete().eq("id", id);
    return { success: true };
}