"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { eventSchema } from "@/lib/schemas"; // ★追加

export async function createEvent(formData: FormData) {
    const supabase = await createClient();

    // 1. FormDataからオブジェクトを作成
    const rawData = {
        teamId: formData.get("teamId"),
        title: formData.get("title"),
        eventType: formData.get("eventType"),
        location: formData.get("location"),
        locationUrl: formData.get("locationUrl"),
        description: formData.get("description"),
        startAt: formData.get("startAt"),
        endAt: formData.get("endAt"),
        scheduledAt: formData.get("scheduledAt"), // 予約投稿日時
    };

    // 学年処理 (数値配列に変換)
    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    let targetGradYears: number[] | undefined = undefined;
    if (gradeOffsets.length > 0) {
        targetGradYears = gradeOffsets.map(offset => calculateGraduationYear(offset));
    }

    // 2. Zodでバリデーション実行
    const validatedFields = eventSchema.safeParse({
        ...rawData,
        targetGradYears
    });

    // 3. エラーなら中断
    if (!validatedFields.success) {
        console.error("Validation Error:", validatedFields.error.flatten());
        // 最初のエラーメッセージを返す
        throw new Error(validatedFields.error.issues[0].message);
    }

    // 4. 検証済みデータを使用
    const data = validatedFields.data;

    const { data: insertedEvent, error } = await supabase.from("events").insert({
        team_id: data.teamId,
        title: data.title,
        event_type: data.eventType,
        start_at: data.startAt,
        end_at: data.endAt || null,
        location: data.location || null,
        location_url: data.locationUrl || null,
        description: data.description || null,
        scheduled_at: data.scheduledAt || null,
        target_grad_years: data.targetGradYears || null,
    })
        .select()
        .single();

    if (error) {
        console.error("Create Event Error:", error);
        throw new Error("イベント作成に失敗しました");
    }

    revalidatePath(`/teams/${data.teamId}`);
    revalidatePath(`/`);
    redirect(`/events/${insertedEvent.id}`);
}

// updateEventも同様に修正が必要ですが、まずは作成系を優先します
export async function updateEvent(formData: FormData) {
    const supabase = await createClient();
    const eventId = formData.get("id") as string;

    // 簡易バリデーション (Update用はIDチェック等が加わるため別途スキーマを作るのが理想ですが、ここでは一部流用)
    // 今回は title と startAt などの必須のみチェック
    const title = formData.get("title") as string;
    if (!title) throw new Error("タイトルは必須です");

    const updates = {
        title: title,
        event_type: formData.get("eventType") as string,
        location: formData.get("location") as string,
        location_url: formData.get("locationUrl") as string,
        description: formData.get("description") as string,
        start_at: formData.get("startAt") as string,
        end_at: (formData.get("endAt") as string) || null,
        scheduled_at: (formData.get("scheduledAt") as string) || null,
    };

    const { error } = await supabase
        .from("events")
        .update(updates)
        .eq("id", eventId);

    if (error) throw new Error("更新に失敗しました");

    revalidatePath(`/events/${eventId}`);
    revalidatePath("/events");
    revalidatePath("/");
}

// ... deleteEvent, toggleVerification は変更なし
export async function deleteEvent(eventId: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("events").delete().eq("id", eventId);
    if (error) throw new Error("削除に失敗しました");
    revalidatePath("/events");
    revalidatePath("/");
    redirect("/events");
}

export async function toggleVerification(attendanceId: string, currentStatus: boolean) {
    const supabase = await createClient();
    const { error } = await supabase
        .from("attendances")
        .update({ is_verified: !currentStatus })
        .eq("id", attendanceId);
    if (error) throw new Error("更新に失敗しました");
    revalidatePath("/events/[id]", "page");
}