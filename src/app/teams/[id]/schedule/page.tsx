import { createClient } from "@/utils/supabase/server";
import { EventsClient } from "@/app/events/events-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { redirect } from "next/navigation";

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

    const queryParams = await searchParams;
    const page = typeof queryParams.page === "string" ? Number(queryParams.page) : 1;
    const per_page = typeof queryParams.per_page === "string" ? Number(queryParams.per_page) : 10;

    // イベント取得
    const start = (page - 1) * per_page;
    const end = start + per_page - 1;

    // 1. リスト表示用（ページネーションあり）
    const listQuery = supabase
        .from("events")
        .select("*, teams(name, logo_url), attendances(status)", { count: "exact" })
        .eq("team_id", teamId)
        .order("start_at", { ascending: true })
        .range(start, end);

    // 2. ★追加: カレンダーマーカー用（軽量データ、未来1年分）
    const oneYearLater = new Date();
    oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

    const calendarQuery = supabase
        .from("events")
        .select("id, start_at, team_id")
        .eq("team_id", teamId)
        .lte("start_at", oneYearLater.toISOString());

    const [listRes, calendarRes] = await Promise.all([listQuery, calendarQuery]);

    // RLSにより自動的にフィルタリングされる
    const events = listRes.data || [];
    const count = listRes.count || 0;
    const calendarEvents = calendarRes.data || [];

    return (
        <div className="space-y-6">
            <EventsClient
                events={events}
                calendarEvents={calendarEvents} // ★追加: 渡す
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