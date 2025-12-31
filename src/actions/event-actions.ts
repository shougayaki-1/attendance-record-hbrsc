"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { calculateGraduationYear } from "@/lib/grade-logic";

export async function createEvent(formData: FormData) {
    const supabase = await createClient();

    const teamId = formData.get("teamId") as string;
    const title = formData.get("title") as string;
    const location = formData.get("location") as string;
    const locationUrl = formData.get("locationUrl") as string;
    const description = formData.get("description") as string;
    const eventType = formData.get("eventType") as string;
    const startAt = formData.get("startAt") as string;
    const scheduledAt = formData.get("scheduledAt") as string || new Date().toISOString();
    const endAt = formData.get("endAt") as string;

    // 学年処理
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
        scheduled_at: scheduledAt,
    })
        .select()
        .single();

    if (error) {
        console.error("Create Event Error:", error);
        throw new Error("イベント作成に失敗しました");
    }

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/`);
    redirect(`/events/${data.id}`);
}