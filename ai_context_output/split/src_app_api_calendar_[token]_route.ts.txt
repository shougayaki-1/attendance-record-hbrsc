import { createClient } from "@supabase/supabase-js";

// サービスロールを使用して、外部アプリからのアクセス（Cookieなし）でもデータを取得できるようにします
const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(
    request: Request,
    { params }: { params: Promise<{ token: string }> }
) {
    const { token } = await params;

    // 1. トークンからユーザーを特定
    const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("calendar_token", token)
        .single();

    if (profileError || !profile) {
        return new Response("Invalid Token", { status: 404 });
    }

    // 2. ユーザーが関わっている全チームのIDと権限を取得
    const { data: adminRoles } = await supabaseAdmin.from("team_admins").select("team_id, role").eq("user_id", profile.id);
    const { data: owned } = await supabaseAdmin.from("teams").select("id").eq("owner_id", profile.id);
    const { data: familyUser } = await supabaseAdmin.from("family_users").select("family_id").eq("user_id", profile.id).single();

    let familyTeamIds: string[] = [];
    if (familyUser) {
        const { data: members } = await supabaseAdmin.from("members").select("team_id").eq("family_id", familyUser.family_id);
        familyTeamIds = members?.map(m => m.team_id) || [];
    }

    // 予約投稿（未来の予定）を閲覧できる権限を持つチームID
    const manageableTeamIds = new Set([
        ...(owned?.map(t => t.id) || []),
        ...(adminRoles?.filter(r => ['admin', 'manager'].includes(r.role)).map(r => r.team_id) || [])
    ]);

    // 表示対象となる全チームID
    const allTeamIds = Array.from(new Set([
        ...(adminRoles?.map(a => a.team_id) || []),
        ...(owned?.map(t => t.id) || []),
        ...familyTeamIds
    ]));

    if (allTeamIds.length === 0) {
        return new Response("No Teams Found", { status: 200 });
    }

    // 3. 全チームのイベント（過去3ヶ月〜未来1年）を取得
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 3);

    // 未来1年分
    const endDate = new Date();
    endDate.setFullYear(endDate.getFullYear() + 1);

    const { data: events } = await supabaseAdmin
        .from("events")
        .select("*, teams(name)")
        .in("team_id", allTeamIds)
        .gte("start_at", startDate.toISOString())
        .lte("start_at", endDate.toISOString())
        .order("start_at", { ascending: true });

    if (!events) return new Response("No Events", { status: 200 });

    // 4. メモリ上でフィルタリング (予約投稿のセキュリティ対策)
    const now = new Date();
    const visibleEvents = events.filter(event => {
        // 管理権限があるチームのイベントなら、無条件で表示
        if (manageableTeamIds.has(event.team_id)) return true;

        // それ以外（一般・コーチ）の場合、予約日時が設定されている未来の投稿は隠す
        if (event.scheduled_at && new Date(event.scheduled_at) > now) {
            return false;
        }
        return true;
    });

    // 5. iCalendar (.ics) フォーマットの生成 (UTC対応版)
    // カレンダーアプリでの時間ズレを防ぐため、末尾に 'Z' をつけたUTC形式で出力する
    const formatICSDate = (dateStr: string) => {
        const date = new Date(dateStr);
        // DBに保存されているISO文字列(UTC)を元に、
        // 2023-01-01T09:00:00.000Z -> 20230101T090000Z 形式に変換
        return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    };

    const nowICS = formatICSDate(new Date().toISOString());

    let icsLines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//AttendanceRecord//JP",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        `X-WR-CALNAME:Attendance - 全チーム予定`,
        // "X-WR-TIMEZONE:Asia/Tokyo" <-- 削除: UTC指定(Z)にするため不要
    ];

    visibleEvents.forEach((event) => {
        const start = formatICSDate(event.start_at);
        const end = event.end_at
            ? formatICSDate(event.end_at)
            : formatICSDate(new Date(new Date(event.start_at).getTime() + 60 * 60 * 1000).toISOString());

        icsLines.push("BEGIN:VEVENT");
        icsLines.push(`UID:${event.id}@attendance-record`);
        icsLines.push(`DTSTAMP:${nowICS}`);
        icsLines.push(`DTSTART:${start}`);
        icsLines.push(`DTEND:${end}`);
        icsLines.push(`SUMMARY:[${event.teams.name}] ${event.title}`);

        // エスケープ処理
        if (event.location) {
            icsLines.push(`LOCATION:${event.location.replace(/,/g, "\\,")}`);
        }
        if (event.description) {
            icsLines.push(`DESCRIPTION:${event.description.replace(/\n/g, "\\n")}`);
        }

        icsLines.push("END:VEVENT");
    });

    icsLines.push("END:VCALENDAR");

    // 6. レスポンス（Shift-JISではなくUTF-8で出力）
    return new Response(icsLines.join("\r\n"), {
        headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition": `attachment; filename="attendance-calendar.ics"`,
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
    });
}