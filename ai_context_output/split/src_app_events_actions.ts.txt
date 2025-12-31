"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// --- コーチによる確認チェック (Toggle) ---
export async function toggleVerification(attendanceId: string, currentStatus: boolean) {
    const supabase = await createClient();

    const { error } = await supabase
        .from("attendances")
        .update({ is_verified: !currentStatus })
        .eq("id", attendanceId);

    if (error) throw new Error("更新に失敗しました");

    revalidatePath("/events/[id]", "page");
}

// --- イベント削除 ---
export async function deleteEvent(eventId: string) {
    const supabase = await createClient();

    const { error } = await supabase
        .from("events")
        .delete()
        .eq("id", eventId);

    if (error) throw new Error("削除に失敗しました");

    revalidatePath("/events");
    revalidatePath("/");
    redirect("/events");
}

// --- イベント編集 ---
export async function updateEvent(formData: FormData) {
    const supabase = await createClient();
    const eventId = formData.get("id") as string;

    // ★追加: 予約日時の取得
    const scheduledAt = formData.get("scheduledAt") as string;

    const updates = {
        title: formData.get("title") as string,
        event_type: formData.get("eventType") as string,
        location: formData.get("location") as string,
        location_url: formData.get("locationUrl") as string,
        description: formData.get("description") as string,
        start_at: formData.get("startAt") as string,
        end_at: (formData.get("endAt") as string) || null,
        // ★追加: 更新
        scheduled_at: scheduledAt || null,
    };

    const { error } = await supabase
        .from("events")
        .update(updates)
        .eq("id", eventId);

    if (error) throw new Error("更新に失敗しました");

    revalidatePath(`/events/${eventId}`);
    revalidatePath("/events");
    revalidatePath("/"); // ダッシュボードも更新
}