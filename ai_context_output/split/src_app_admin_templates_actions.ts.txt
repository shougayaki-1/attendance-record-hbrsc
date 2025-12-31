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

    if (error) throw new Error("テンプレートの保存に失敗しました");
    revalidatePath("/admin/templates");
}

export async function deleteEventTemplate(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("event_templates").delete().eq("id", id);
    if (error) throw new Error("テンプレートの削除に失敗しました");
    revalidatePath("/admin/templates");
}

// --- 場所テンプレート ---
export async function upsertLocationTemplate(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const data = {
        team_id: formData.get("teamId") as string,
        name: formData.get("name") as string,
        url: (formData.get("url") as string) || null,
    };

    const { error } = id
        ? await supabase.from("location_templates").update(data).eq("id", id)
        : await supabase.from("location_templates").insert(data);

    if (error) throw new Error("場所の保存に失敗しました");
    revalidatePath("/admin/templates");
}

export async function deleteLocationTemplate(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("location_templates").delete().eq("id", id);
    if (error) throw new Error("場所の削除に失敗しました");
    revalidatePath("/admin/templates");
}

// --- 定型文テンプレート ---
export async function upsertDescriptionTemplate(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const data = {
        team_id: formData.get("teamId") as string,
        title: formData.get("title") as string,
        content: formData.get("content") as string,
    };

    const { error } = id
        ? await supabase.from("description_templates").update(data).eq("id", id)
        : await supabase.from("description_templates").insert(data);

    if (error) throw new Error("定型文の保存に失敗しました");
    revalidatePath("/admin/templates");
}

export async function deleteDescriptionTemplate(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("description_templates").delete().eq("id", id);
    if (error) throw new Error("定型文の削除に失敗しました");
    revalidatePath("/admin/templates");
}

// --- チーム設定 (イベント属性 & デフォルトテンプレート & 学年設定 & ロゴ & 基準年齢) ---
export async function updateTeamConfig(formData: FormData) {
    const supabase = await createClient();
    const teamId = formData.get("teamId") as string;

    const typesText = formData.get("event_type_config") as string;
    const types = typesText.split("\n").map(t => t.trim()).filter(Boolean);

    const defaultTemplateIdRaw = formData.get("default_event_template_id") as string;
    const defaultTemplateId = (defaultTemplateIdRaw && defaultTemplateIdRaw !== "none")
        ? defaultTemplateIdRaw
        : null;

    // 学年設定
    const gradeConfigJson = formData.get("grade_config") as string;
    const gradeConfig = gradeConfigJson ? JSON.parse(gradeConfigJson) : null;

    // 年度開始月
    const fiscalMonth = parseInt(formData.get("fiscal_year_start_month") as string) || 4;

    // ★追加: 基準年齢
    const baseAge = parseInt(formData.get("base_graduation_age") as string) || 12;

    // ロゴURL
    const logoUrl = formData.get("logo_url") as string;

    const { data, error } = await supabase
        .from("teams")
        .update({
            event_type_config: types,
            default_event_template_id: defaultTemplateId,
            grade_config: gradeConfig,
            fiscal_year_start_month: fiscalMonth,
            base_graduation_age: baseAge, // ★保存
            logo_url: logoUrl || null
        })
        .eq("id", teamId)
        .select();

    if (error) {
        console.error("Config Update Error:", error);
        throw new Error("設定の保存に失敗しました");
    }

    if (!data || data.length === 0) {
        throw new Error("更新権限がありません");
    }

    revalidatePath("/admin/templates");
}