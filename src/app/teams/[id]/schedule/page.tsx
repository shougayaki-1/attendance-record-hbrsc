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

    // 権限チェック
    const { data: adminRole } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", teamId)
        .eq("user_id", user.id)
        .single();

    // オーナーチェック
    const { data: teamInfo } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();

    const isManager = !!adminRole || teamInfo?.owner_id === user.id;

    // イベント取得
    const start = (page - 1) * per_page;
    const end = start + per_page - 1;
    const now = new Date().toISOString();

    let query = supabase
        .from("events")
        .select("*, teams(name, logo_url), attendances(status)", { count: "exact" })
        .eq("team_id", teamId)
        .order("start_at", { ascending: true })
        .range(start, end);

    // 管理者以外は予約投稿を隠す
    if (!isManager) {
        query = query.or(`scheduled_at.lte.${now},scheduled_at.is.null`);
    }

    const { data: events, count } = await query;

    return (
        <div className="space-y-6">
            <EventsClient
                events={events || []}
                teams={[]}
                isTeamContext={true}
            />

            <PaginationControls
                hasNextPage={(count || 0) > page * per_page}
                hasPrevPage={page > 1}
                totalCount={count || 0}
            />
        </div>
    );
}