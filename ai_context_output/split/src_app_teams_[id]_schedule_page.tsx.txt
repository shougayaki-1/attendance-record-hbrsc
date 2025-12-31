import { createClient } from "@/utils/supabase/server";
import { EventsClient } from "@/app/events/events-client";
import { PaginationControls } from "@/components/ui/pagination-controls"; // ★追加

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

    // 1. パラメータ取得
    const queryParams = await searchParams;
    const page = typeof queryParams.page === "string" ? Number(queryParams.page) : 1;
    const per_page = typeof queryParams.per_page === "string" ? Number(queryParams.per_page) : 10;

    // 権限チェック
    const { data: adminRole } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", user?.id).single();
    const isManager = !!adminRole;

    // 2. イベント取得 (ページネーション)
    const today = new Date();
    // 過去ログも見れるように範囲を少し広めに、あるいは全期間にするのが一般的ですが
    // ここではパフォーマンス重視で「1年前〜1年後」程度に絞るか、全期間でrangeするか
    // 今回は全期間に対してページネーションをかけます（カレンダービューとの兼ね合いがありますが、リストビュー最適化として）
    const startRange = new Date(today.getFullYear() - 1, 0, 1).toISOString();

    const start = (page - 1) * per_page;
    const end = start + per_page - 1;

    const { data: rawEvents, count } = await supabase
        .from("events")
        .select("*, teams(name, logo_url), attendances(status)", { count: "exact" })
        .eq("team_id", teamId)
        .gte("start_at", startRange) // 必要に応じて調整
        .order("start_at", { ascending: true })
        .range(start, end); // ★範囲指定

    // 予約投稿フィルタリング
    const now = new Date();
    const events = (rawEvents || []).filter((e: any) => {
        if (isManager) return true;
        const scheduledDate = e.scheduled_at ? new Date(e.scheduled_at) : new Date(e.created_at);
        return scheduledDate <= now;
    });

    const totalCount = count || 0;

    return (
        <div className="space-y-6">
            <EventsClient
                events={events}
                teams={[]}
                isTeamContext={true}
            />

            {/* ★ページネーション */}
            <PaginationControls
                hasNextPage={totalCount > page * per_page}
                hasPrevPage={page > 1}
                totalCount={totalCount}
            />
        </div>
    );
}