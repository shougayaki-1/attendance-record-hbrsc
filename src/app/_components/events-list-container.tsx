import { projectCalendarMarkers, projectScheduleRows } from "@/features/attendance-integration/product-schedule-display";
import { createClient } from "@/utils/supabase/server";
import { EventsClient } from "@/app/events/events-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { getUserContext } from "@/lib/fetchers";
import { hasRole } from "@/lib/permissions";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { EventWithTeam, EventWithMyAttendance } from "@/types/app";

type Props = {
    page: number;
    per_page: number;
};

export async function EventsListContainer({ page, per_page }: Props) {
    const supabase = await createClient();
    const ctx = await getUserContext();

    if (!ctx) return null;
    const { allTeamIds, manageableTeamIds, roleMap, familyMembers } = ctx;

    let events: EventWithMyAttendance[] = [];
    let calendarEvents: Partial<EventWithTeam>[] = [];
    let totalCount = 0;
    let myTeams: { id: string; name: string }[] = [];

    if (allTeamIds.length > 0) {
        // チーム一覧取得
        const { data: teamsData } = await supabase
            .from("teams")
            .select("id, name")
            .in("id", allTeamIds)
            .order("name");
        myTeams = teamsData || [];

        const start = (page - 1) * per_page;
        const end = start + per_page - 1;
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        // 1. リスト表示用データ取得
        const listQuery = supabase
            .from("events")
            .select("*, teams(name, logo_url), attendances(status, member_id)", { count: "exact" })
            .in("team_id", allTeamIds)
            .gte("start_at", todayStart.toISOString())
            .order("start_at", { ascending: true })
            .range(start, end);

        // 2. カレンダーマーカー用データ取得
        const oneYearLater = new Date();
        oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

        const calendarQuery = supabase
            .from("events")
            .select("id, start_at, team_id, scheduled_at, target_grad_years, target_group_ids")
            .in("team_id", allTeamIds)
            .gte("start_at", oneYearAgo.toISOString())
            .lte("start_at", oneYearLater.toISOString());

        const [listRes, calendarRes] = await Promise.all([listQuery, calendarQuery]);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rawEvents = listRes.data || [];
        const rawCalendarEvents = calendarRes.data || [];
        totalCount = listRes.count || 0;
        const now = new Date();

        // フィルタリングロジック
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const isVisibleEvent = (event: any) => {
            if (manageableTeamIds.has(event.team_id)) return true;
            if (event.scheduled_at && new Date(event.scheduled_at) > now) return false;

            const role = roleMap.get(event.team_id);
            if (role && hasRole(role, 'coach')) return true;

            const hasGradTarget = event.target_grad_years && event.target_grad_years.length > 0;
            const hasGroupTarget = event.target_group_ids && event.target_group_ids.length > 0;
            if (!hasGradTarget && !hasGroupTarget) return true;

            const myChildren = familyMembers.filter(m => m.team_id === event.team_id);
            return myChildren.some(child => {
                const isGradMatch = hasGradTarget && event.target_grad_years.includes(child.graduation_year || 0);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const isGroupMatch = hasGroupTarget && child.group_members?.some((gm: any) => event.target_group_ids.includes(gm.group_id));
                return isGradMatch || isGroupMatch;
            });
        };

        // データ整形
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        events = rawEvents.map((e: any) => {
            const teamData = Array.isArray(e.teams) ? e.teams[0] : e.teams;
            const targetChildren = familyMembers.filter(m => m.team_id === e.team_id);

            const required = targetChildren.length;
            let completed = 0;
            if (required > 0) {
                const childIds = new Set(targetChildren.map(c => c.id));
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const myResponses = e.attendances.filter((a: any) =>
                    childIds.has(a.member_id) && a.status !== ATTENDANCE_STATUS.UNDECIDED
                );
                completed = myResponses.length;
            }

            return {
                ...e,
                teams: teamData ? { name: teamData.name, logo_url: teamData.logo_url } : null,
                attendances: e.attendances || [],
                myAttendance: { required, completed }
            } as EventWithMyAttendance;
        }).filter(isVisibleEvent);

        calendarEvents = rawCalendarEvents.filter(isVisibleEvent);
    }

    return (
        <>
            <EventsClient
                events={projectScheduleRows(events)}
                calendarEvents={projectCalendarMarkers(calendarEvents)}
                teams={myTeams}
            />
            <PaginationControls
                hasNextPage={totalCount > page * per_page}
                hasPrevPage={page > 1}
                totalCount={totalCount}
            />
        </>
    );
}