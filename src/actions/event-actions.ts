"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { eventSchema } from "@/lib/schemas";

export async function createEvent(formData: FormData) {
    const supabase = await createClient();

    const rawData = {
        teamId: formData.get("teamId"),
        title: formData.get("title"),
        eventType: formData.get("eventType"),
        location: formData.get("location"),
        locationUrl: formData.get("locationUrl"),
        description: formData.get("description"),
        startAt: formData.get("startAt"),
        endAt: formData.get("endAt"),
        scheduledAt: formData.get("scheduledAt"),
    };

    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    let targetGradYears: number[] | undefined = undefined;
    if (gradeOffsets.length > 0) {
        targetGradYears = gradeOffsets.map(offset => calculateGraduationYear(offset));
    }

    const validatedFields = eventSchema.safeParse({ ...rawData, targetGradYears });

    if (!validatedFields.success) {
        return { error: validatedFields.error.issues[0].message };
    }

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
    }).select().single();

    if (error) return { error: "作成に失敗しました" };

    revalidatePath(`/teams/${data.teamId}`);
    revalidatePath(`/events`);
    revalidatePath(`/`);
    return { success: true, id: insertedEvent.id };
}

export async function updateEvent(formData: FormData) {
    const supabase = await createClient();
    const eventId = formData.get("id") as string;

    const updates = {
        title: formData.get("title") as string,
        event_type: formData.get("eventType") as string,
        location: formData.get("location") as string,
        location_url: formData.get("locationUrl") as string,
        description: formData.get("description") as string,
        start_at: formData.get("startAt") as string,
        end_at: (formData.get("endAt") as string) || null,
        scheduled_at: (formData.get("scheduledAt") as string) || null,
    };

    const { error } = await supabase.from("events").update(updates).eq("id", eventId);

    if (error) return { error: "更新に失敗しました" };

    revalidatePath(`/events/${eventId}`);
    revalidatePath("/events");
    revalidatePath("/");
    return { success: true };
}

export async function deleteEvent(eventId: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("events").delete().eq("id", eventId);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath("/events");
    revalidatePath("/");
    return { success: true };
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