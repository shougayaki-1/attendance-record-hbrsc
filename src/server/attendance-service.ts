import "server-only";

import { z } from "zod";
import { ApiError } from "@/server/api-errors";
import { createAdminClient } from "@/server/admin-client";
import { isAttendanceClosed, isAttendanceTarget } from "@/lib/attendance-policy";

const attendanceInput = z.object({
    memberId: z.string().uuid(),
    status: z.enum(["undecided", "present", "late", "early_leave", "absent"]),
    note: z.string().max(1000).nullable().optional(),
    isVerified: z.boolean().optional(),
});

export type AttendanceMutation = z.infer<typeof attendanceInput>;

export async function updateAttendanceForUser(userId: string, eventId: string, input: unknown) {
    const parsed = attendanceInput.safeParse(input);
    if (!parsed.success) {
        throw new ApiError("入力内容に誤りがあります", 422,
            parsed.error.flatten().fieldErrors as Record<string, string[]>);
    }

    const admin = createAdminClient();
    const [{ data: event }, { data: member }] = await Promise.all([
        admin.from("events")
            .select("id,team_id,response_deadline,allow_late_answer,target_grad_years,target_group_ids")
            .eq("id", eventId).maybeSingle(),
        admin.from("members")
            .select("id,team_id,family_id,graduation_year,status,group_members(group_id)")
            .eq("id", parsed.data.memberId).maybeSingle(),
    ]);
    if (!event) throw new ApiError("イベントが見つかりません", 404);
    if (!member || member.team_id !== event.team_id || member.status === "archived") {
        throw new ApiError("対象メンバーが見つかりません", 404);
    }

    const [{ data: team }, { data: role }, { data: familyUser }] = await Promise.all([
        admin.from("teams").select("owner_id").eq("id", event.team_id).maybeSingle(),
        admin.from("team_admins").select("role").eq("team_id", event.team_id).eq("user_id", userId).maybeSingle(),
        member.family_id
            ? admin.from("family_users").select("user_id").eq("family_id", member.family_id).eq("user_id", userId).maybeSingle()
            : Promise.resolve({ data: null }),
    ]);
    const isStaff = team?.owner_id === userId || ["admin", "manager", "coach"].includes(role?.role ?? "");
    const isParent = Boolean(familyUser);
    if (!isStaff && !isParent) throw new ApiError("権限がありません", 403);

    const policy = {
        targetGradYears: event.target_grad_years ?? [], targetGroupIds: event.target_group_ids ?? [],
        responseDeadline: event.response_deadline, allowLateAnswer: event.allow_late_answer,
    };
    const groups = (member.group_members as { group_id: string }[] | null) ?? [];
    if (!isAttendanceTarget({ graduationYear: member.graduation_year, groupIds: groups.map(g => g.group_id) }, policy)) {
        throw new ApiError("このイベントの対象メンバーではありません", 403);
    }

    if (!isStaff && isAttendanceClosed(policy)) {
        throw new ApiError("回答期限を過ぎています。変更が必要な場合はコーチへ連絡してください。", 403);
    }
    if (parsed.data.isVerified !== undefined && !isStaff) {
        throw new ApiError("検証状態を変更する権限がありません", 403);
    }

    const update: {
        event_id: string; member_id: string; status: AttendanceMutation["status"];
        note: string | null; updated_at: string; is_verified?: boolean;
    } = {
        event_id: eventId,
        member_id: member.id,
        status: parsed.data.status,
        note: parsed.data.note?.trim() || null,
        updated_at: new Date().toISOString(),
    };
    if (parsed.data.isVerified !== undefined) update.is_verified = parsed.data.isVerified;
    else if (!isStaff) update.is_verified = false;

    const { data, error } = await admin.from("attendances")
        .upsert(update, { onConflict: "event_id,member_id" })
        .select("id,event_id,member_id,status,note,is_verified,updated_at").single();
    if (error || !data) throw new ApiError("出欠の更新に失敗しました", 500);
    return data;
}
