import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import webpush from "web-push";
import { Database } from "@/types/supabase";
import { env } from "@/env";
import { sendApnsToUsers } from "@/lib/apns";
import { formatJst } from "@/lib/date-utils";

// iOS ネイティブ版からの出欠リマインダー送信。
// iOS は Server Actions を呼べないため、Supabase アクセストークン(Bearer)で認証する REST 経路を提供し、
// 既存の APNs / Web-Push 基盤を再利用する（src/actions/event-actions.ts sendAttendanceReminder と等価）。

const supabaseAdmin = createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
);

const MANAGER_ROLES = ["owner", "admin", "manager"];

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: eventId } = await params;

    // 1. Bearer トークンで呼び出しユーザーを検証
    const authHeader = request.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. イベント取得
    const { data: event } = await supabaseAdmin
        .from("events")
        .select("id, team_id, title, start_at, target_grad_years, target_group_ids, teams(name)")
        .eq("id", eventId)
        .single();
    if (!event) {
        return NextResponse.json({ error: "イベントが見つかりません" }, { status: 404 });
    }

    // 3. 権限チェック（owner/admin/manager）
    const { data: ownerTeam } = await supabaseAdmin
        .from("teams").select("id").eq("id", event.team_id).eq("owner_id", user.id).maybeSingle();
    const { data: adminRow } = await supabaseAdmin
        .from("team_admins").select("role").eq("team_id", event.team_id).eq("user_id", user.id).maybeSingle();
    const isManager = Boolean(ownerTeam) || (adminRow !== null && MANAGER_ROLES.includes(adminRow.role));
    if (!isManager) {
        return NextResponse.json({ error: "権限がありません" }, { status: 403 });
    }

    // 4. 未回答の対象メンバーを特定
    const { data: members } = await supabaseAdmin
        .from("members")
        .select("id, family_id, graduation_year, status, group_members(group_id)")
        .eq("team_id", event.team_id);

    const { data: attendances } = await supabaseAdmin
        .from("attendances").select("member_id, status").eq("event_id", eventId);
    const answered = new Set(
        (attendances ?? []).filter(a => a.status !== "undecided").map(a => a.member_id)
    );

    const gradYears = event.target_grad_years ?? [];
    const groupIds = event.target_group_ids ?? [];
    const hasTarget = gradYears.length > 0 || groupIds.length > 0;

    const targetMembers = (members ?? []).filter((m) => {
        if (answered.has(m.id) || m.status === "archived") return false;
        if (!hasTarget) return true;
        if (m.graduation_year !== null && gradYears.includes(m.graduation_year)) return true;
        const gm = (m.group_members as { group_id: string }[] | null) ?? [];
        return gm.some(g => groupIds.includes(g.group_id));
    });

    if (targetMembers.length === 0) {
        return NextResponse.json({ error: "未回答のメンバーがいません" }, { status: 400 });
    }

    // 5. 通知先ユーザー(家族)を解決
    const familyIds = Array.from(
        new Set(targetMembers.map(m => m.family_id).filter((x): x is string => x !== null))
    );
    if (familyIds.length === 0) {
        return NextResponse.json({ success: true, sent: 0 });
    }
    const { data: familyUsers } = await supabaseAdmin
        .from("family_users").select("user_id").in("family_id", familyIds);
    const userIds = Array.from(new Set((familyUsers ?? []).map(u => u.user_id)));
    if (userIds.length === 0) {
        return NextResponse.json({ success: true, sent: 0 });
    }

    const teamName = (Array.isArray(event.teams) ? event.teams[0] : event.teams)?.name ?? "チーム";
    const dateStr = formatJst(event.start_at, "M/d(E)");
    const payload = {
        title: `【回答のお願い】${teamName}`,
        body: `${dateStr} の出欠回答がまだです。`,
        url: `/events/${eventId}`,
    };

    // 6. APNs（iOS）送信
    await sendApnsToUsers(supabaseAdmin, userIds, payload);

    // 7. Web-Push 送信
    let pushCount = 0;
    if (env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
        try {
            webpush.setVapidDetails(
                "mailto:app.admin@hbrsc.org",
                env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
                env.VAPID_PRIVATE_KEY
            );
            const { data: subs } = await supabaseAdmin
                .from("push_subscriptions").select("*").in("user_id", userIds);
            const results = await Promise.allSettled(
                (subs ?? []).map(s => webpush.sendNotification(
                    { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } },
                    JSON.stringify(payload)
                ))
            );
            pushCount = results.filter(r => r.status === "fulfilled").length;
        } catch (e) {
            console.error("Reminder web-push error:", e);
        }
    }

    return NextResponse.json({ success: true, targets: targetMembers.length, webPush: pushCount });
}
