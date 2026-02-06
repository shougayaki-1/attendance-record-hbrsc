import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { unstable_cache } from "next/cache";
import { env } from "@/env";

// 型定義付きのクライアントを作成
// 注意: Route Handler内での admin クライアント作成
const supabaseAdmin = createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY
);

// キャッシュ付きのデータ取得関数
const getCachedCalendarData = async (token: string) => {
    return await unstable_cache(
        async () => {
            // 1. トークンからユーザーを特定
            const { data: profile, error: profileError } = await supabaseAdmin
                .from("profiles")
                .select("id")
                .eq("calendar_token", token)
                .single();

            if (profileError || !profile) {
                return null;
            }

            // 2. ユーザーが関わっている全チームのIDと権限を取得
            const { data: adminRoles } = await supabaseAdmin.from("team_admins").select("team_id, role").eq("user_id", profile.id);
            const { data: owned } = await supabaseAdmin.from("teams").select("id").eq("owner_id", profile.id);
            const { data: familyUser } = await supabaseAdmin.from("family_users").select("family_id").eq("user_id", profile.id).single();

            let familyTeamIds: string[] = [];
            if (familyUser) {
                const { data: members } = await supabaseAdmin.from("members").select("team_id").eq("family_id", familyUser.family_id);
                familyTeamIds = members?.map((m) => m.team_id) || [];
            }

            // 表示対象となる全チームID
            const allTeamIds = Array.from(new Set([
                ...(adminRoles?.map((a) => a.team_id) || []),
                ...(owned?.map((t) => t.id) || []),
                ...familyTeamIds
            ]));

            // 管理権限があるチームID（予約投稿を表示するため）
            const manageableTeamIds = new Set([
                ...(owned?.map((t) => t.id) || []),
                ...(adminRoles?.filter((r) => ['admin', 'manager', 'owner'].includes(r.role)).map((r) => r.team_id) || [])
            ]);

            if (allTeamIds.length === 0) {
                return { events: [], manageableTeamIds: new Set<string>() };
            }

            // 3. 全チームのイベント（過去3ヶ月〜未来1年）を取得
            const startDate = new Date();
            startDate.setMonth(startDate.getMonth() - 3);

            const endDate = new Date();
            endDate.setFullYear(endDate.getFullYear() + 1);

            const { data: events } = await supabaseAdmin
                .from("events")
                .select("*, teams(name)")
                .in("team_id", allTeamIds)
                .gte("start_at", startDate.toISOString())
                .lte("start_at", endDate.toISOString())
                .order("start_at", { ascending: true });

            return { events: events || [], manageableTeamIds };
        },
        [`calendar-data-${token}`], // Cache Key
        {
            revalidate: 3600, // 1時間キャッシュ
            tags: [`calendar-${token}`]
        }
    )();
};

export async function GET(
    request: Request,
    { params }: { params: Promise<{ token: string }> }
) {
    const { token } = await params;

    const data = await getCachedCalendarData(token);

    if (!data) {
        return new Response("Invalid Token", { status: 404 });
    }

    const { events, manageableTeamIds } = data;

    if (events.length === 0) {
        return new Response("No Events", { status: 200 });
    }

    // 4. メモリ上でフィルタリング
    const now = new Date();

    // 型定義: Supabaseの戻り値型を利用
    type EventRow = typeof events[number];

    const visibleEvents = events.filter((event: EventRow) => {
        // 管理権限があるチームのイベントなら、無条件で表示
        if (manageableTeamIds.has(event.team_id)) return true;

        // それ以外（一般・コーチ）の場合、予約日時が設定されている未来の投稿は隠す
        if (event.scheduled_at && new Date(event.scheduled_at) > now) {
            return false;
        }
        return true;
    });

    // 5. iCalendar (.ics) フォーマットの生成
    const formatICSDate = (dateStr: string) => {
        const date = new Date(dateStr);
        // UTC文字列 "YYYYMMDDTHHmmSSZ" を生成
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
    };

    const nowICS = formatICSDate(new Date().toISOString());

    // 変更: let から const に (prefer-const)
    const icsLines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//AttendanceRecord//JP",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        `X-WR-CALNAME:Attendance - 全チーム予定`,
    ];

    visibleEvents.forEach((event) => {
        // teams は結合されているため、配列か単体かを確認して安全にアクセス
        const teamData = Array.isArray(event.teams) ? event.teams[0] : event.teams;
        const teamName = teamData?.name || 'Team';

        const start = formatICSDate(event.start_at);
        const end = event.end_at
            ? formatICSDate(event.end_at)
            : formatICSDate(new Date(new Date(event.start_at).getTime() + 60 * 60 * 1000).toISOString());

        icsLines.push("BEGIN:VEVENT");
        icsLines.push(`UID:${event.id}@attendance-record`);
        icsLines.push(`DTSTAMP:${nowICS}`);
        icsLines.push(`DTSTART:${start}`);
        icsLines.push(`DTEND:${end}`);
        icsLines.push(`SUMMARY:[${teamName}] ${event.title}`);

        if (event.location) {
            icsLines.push(`LOCATION:${event.location.replace(/,/g, "\\,")}`);
        }
        if (event.description) {
            icsLines.push(`DESCRIPTION:${event.description.replace(/\n/g, "\\n")}`);
        }

        icsLines.push("END:VEVENT");
    });

    icsLines.push("END:VCALENDAR");

    return new Response(icsLines.join("\r\n"), {
        headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition": `attachment; filename="attendance-calendar.ics"`,
            "Cache-Control": "public, max-age=3600, s-maxage=3600",
        },
    });
}