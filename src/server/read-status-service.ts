import "server-only";

import { ApiError } from "@/server/api-errors";
import { createAdminClient } from "@/server/admin-client";
import { requireManager } from "@/server/permissions";
import { isAttendanceTarget } from "@/lib/attendance-policy";

export async function markEventReadForUser(userId: string, eventId: string) {
    const admin = createAdminClient();
    const [{ data: event }, { data: family }] = await Promise.all([
        admin.from("events").select("team_id,target_grad_years,target_group_ids").eq("id", eventId).maybeSingle(),
        admin.from("family_users").select("family_id").eq("user_id", userId).maybeSingle(),
    ]);
    if (!event) throw new ApiError("イベントが見つかりません", 404);
    if (!family) return 0;
    const { data: members } = await admin.from("members")
        .select("id,graduation_year,status,group_members(group_id)")
        .eq("family_id", family.family_id).eq("team_id", event.team_id).eq("status", "active");
    const targets = (members ?? []).filter(member => isAttendanceTarget({
        graduationYear: member.graduation_year,
        groupIds: ((member.group_members as { group_id: string }[] | null) ?? []).map(row => row.group_id),
    }, {
        targetGradYears: event.target_grad_years ?? [], targetGroupIds: event.target_group_ids ?? [],
        responseDeadline: null, allowLateAnswer: true,
    }));
    if (targets.length) {
        const { error } = await admin.from("event_reads").upsert(
            targets.map(member => ({ event_id: eventId, member_id: member.id, read_at: new Date().toISOString() })),
            { onConflict: "event_id,member_id" }
        );
        if (error) throw new ApiError("既読を記録できませんでした", 500);
    }
    return targets.length;
}

export async function eventReadStatus(userId: string, eventId: string) {
    const admin = createAdminClient();
    const { data: event } = await admin.from("events")
        .select("team_id,target_grad_years,target_group_ids").eq("id", eventId).maybeSingle();
    if (!event) throw new ApiError("イベントが見つかりません", 404);
    await requireManager(userId, event.team_id);
    const [{ data: members }, { data: reads }] = await Promise.all([
        admin.from("members").select("id,name,graduation_year,group_members(group_id)")
            .eq("team_id", event.team_id).eq("status", "active").order("name"),
        admin.from("event_reads").select("member_id,read_at").eq("event_id", eventId),
    ]);
    const readMap = new Map((reads ?? []).map(row => [row.member_id, row.read_at]));
    return (members ?? []).filter(member => isAttendanceTarget({
        graduationYear: member.graduation_year,
        groupIds: ((member.group_members as { group_id: string }[] | null) ?? []).map(row => row.group_id),
    }, {
        targetGradYears: event.target_grad_years ?? [], targetGroupIds: event.target_group_ids ?? [],
        responseDeadline: null, allowLateAnswer: true,
    })).map(member => ({ memberId: member.id, name: member.name, readAt: readMap.get(member.id) ?? null }));
}

export async function markAnnouncementReadForUser(userId: string, announcementId: string) {
    const admin = createAdminClient();
    const { data: announcement } = await admin.from("announcements").select("id").eq("id", announcementId).maybeSingle();
    if (!announcement) throw new ApiError("お知らせが見つかりません", 404);
    const { error } = await admin.from("announcement_reads").upsert(
        { announcement_id: announcementId, user_id: userId, read_at: new Date().toISOString() },
        { onConflict: "announcement_id,user_id" }
    );
    if (error) throw new ApiError("既読を記録できませんでした", 500);
}

export async function announcementReadStatus(userId: string, announcementId: string) {
    const admin = createAdminClient();
    const { data: announcement } = await admin.from("announcements")
        .select("team_id,target_grad_years,target_group_ids").eq("id", announcementId).maybeSingle();
    if (!announcement) throw new ApiError("お知らせが見つかりません", 404);
    await requireManager(userId, announcement.team_id);
    const [{ data: members }, { data: admins }, { data: team }, { data: reads }] = await Promise.all([
        admin.from("members").select("family_id,graduation_year,group_members(group_id)")
            .eq("team_id", announcement.team_id).eq("status", "active"),
        admin.from("team_admins").select("user_id").eq("team_id", announcement.team_id),
        admin.from("teams").select("owner_id").eq("id", announcement.team_id).single(),
        admin.from("announcement_reads").select("user_id,read_at").eq("announcement_id", announcementId),
    ]);
    const familyIds = (members ?? []).filter(member => isAttendanceTarget({
        graduationYear: member.graduation_year,
        groupIds: ((member.group_members as { group_id: string }[] | null) ?? []).map(row => row.group_id),
    }, {
        targetGradYears: announcement.target_grad_years ?? [], targetGroupIds: announcement.target_group_ids ?? [],
        responseDeadline: null, allowLateAnswer: true,
    })).map(member => member.family_id).filter((id): id is string => Boolean(id));
    const { data: familyUsers } = familyIds.length
        ? await admin.from("family_users").select("user_id").in("family_id", familyIds)
        : { data: [] };
    const ids = Array.from(new Set([team?.owner_id, ...(admins ?? []).map(x => x.user_id), ...(familyUsers ?? []).map(x => x.user_id)].filter(Boolean))) as string[];
    const { data: profiles } = ids.length ? await admin.from("profiles").select("id,name,email").in("id", ids) : { data: [] };
    const readMap = new Map((reads ?? []).map(row => [row.user_id, row.read_at]));
    return (profiles ?? []).map(profile => ({ userId: profile.id, name: profile.name, email: profile.email, readAt: readMap.get(profile.id) ?? null }));
}
