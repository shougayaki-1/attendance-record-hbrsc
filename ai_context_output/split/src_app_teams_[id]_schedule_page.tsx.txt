import { createClient } from "@/utils/supabase/server";
import { EventsClient } from "@/app/events/events-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { redirect } from "next/navigation";
import { Role, hasRole } from "@/lib/permissions";

export default async function TeamSchedulePage({
    params,
    searchParams
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const { id: teamId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 権限確認
    const [teamRes, adminRes] = await Promise.all([
        supabase.from("teams").select("owner_id").eq("id", teamId).single(),
        supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", user.id).single()
    ]);

    let role: Role = 'general';
    if (teamRes.data?.owner_id === user.id) role = 'owner';
    else if (adminRes.data) role = adminRes.data.role as Role;

    const queryParams = await searchParams;
    const page = typeof queryParams.page === "string" ? Number(queryParams.page) : 1;
    const per_page = typeof queryParams.per_page === "string" ? Number(queryParams.per_page) : 10;

    const start = (page - 1) * per_page;
    const end = start + per_page - 1;

    // ★修正: 「今日以降」のイベントを取得
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 1. リスト表示用
    const listQuery = supabase
        .from("events")
        .select("*, teams(name, logo_url), attendances(status)", { count: "exact" })
        .eq("team_id", teamId)
        .gte("start_at", today.toISOString()) // 今日以降
        .order("start_at", { ascending: true })
        .range(start, end);

    // 2. カレンダーマーカー用
    const oneYearLater = new Date();
    oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

    const calendarQuery = supabase
        .from("events")
        .select("id, start_at, team_id, scheduled_at")
        .eq("team_id", teamId)
        .lte("start_at", oneYearLater.toISOString());

    const [listRes, calendarRes] = await Promise.all([listQuery, calendarQuery]);

    const rawEvents = listRes.data || [];
    const count = listRes.count || 0;
    const rawCalendarEvents = calendarRes.data || [];

    // 予約投稿フィルタリング
    const now = new Date();
    const isManager = hasRole(role, 'manager');

    const events = rawEvents.filter(e => {
        if (isManager) return true;
        if (e.scheduled_at && new Date(e.scheduled_at) > now) return false;
        return true;
    });

    const calendarEvents = rawCalendarEvents.filter(e => {
        if (isManager) return true;
        if (e.scheduled_at && new Date(e.scheduled_at) > now) return false;
        return true;
    });

    return (
        <div className="space-y-6">
            <EventsClient
                events={events}
                calendarEvents={calendarEvents}
                teams={[]}
                isTeamContext={true}
            />

            <PaginationControls
                hasNextPage={count > page * per_page}
                hasPrevPage={page > 1}
                totalCount={count}
            />
        </div>
    );
}