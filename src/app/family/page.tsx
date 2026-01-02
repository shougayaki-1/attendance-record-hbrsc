import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { ClaimMemberDialog } from "./claim-dialog";
import { AttendanceToggle } from "./attendance-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { MemberWithTeam, Event } from "@/types/app";

export default async function FamilyPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    // 1. 家族ID取得
    const { data: familyUser } = await supabase
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .single();

    if (!familyUser) redirect("/");

    // 2. メンバー取得
    const { data: rawMembers } = await supabase
        .from("members")
        .select("id, name, team_id, avatar_url, teams(name, category), graduation_year, birth_month")
        .eq("family_id", familyUser.family_id);

    // 型安全なマッピング
    const members: MemberWithTeam[] = (rawMembers || []).map((m: any) => {
        const teamData = Array.isArray(m.teams) ? m.teams[0] : m.teams;
        return {
            ...m,
            teams: teamData ? { name: teamData.name, category: teamData.category } : null
        };
    });

    if (members.length === 0) {
        return (
            <div className="min-h-screen bg-gray-50 p-6 flex flex-col items-center">
                <h1 className="text-2xl font-bold mb-4">My Family</h1>
                <p className="text-gray-500 mb-4">子供がまだ連携されていません。</p>
                <div className="bg-white p-6 rounded shadow">
                    <ClaimMemberDialog />
                </div>
            </div>
        );
    }

    // 3. イベントと出欠状況を取得
    const memberIds = members.map(m => m.id);
    const teamIds = Array.from(new Set(members.map(m => m.team_id)));

    const { data: events } = await supabase
        .from("events")
        .select("*")
        .in("team_id", teamIds)
        .gte("start_at", new Date().toISOString())
        .order("start_at", { ascending: true })
        .limit(10);

    const { data: attendances } = await supabase
        .from("attendances")
        .select("*")
        .in("member_id", memberIds)
        .in("event_id", events?.map(e => e.id) || []);

    return (
        <div className="min-h-screen bg-gray-50 p-4 md:p-6">
            <div className="max-w-3xl mx-auto space-y-6">

                <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
                    <h1 className="text-xl font-bold text-gray-900">My Family Dashboard</h1>
                    <div className="flex gap-2">
                        <Button variant="ghost" size="sm" asChild>
                            <Link href="/">戻る</Link>
                        </Button>
                        <ClaimMemberDialog />
                    </div>
                </div>

                {members.map((member) => {
                    const myEvents = events?.filter(e => e.team_id === member.team_id) || [];

                    return (
                        <Card key={member.id} className="overflow-hidden border-0 shadow-soft rounded-2xl">
                            <CardHeader className="bg-slate-50/50 py-4 border-b flex flex-row justify-between items-center px-5">
                                <div className="flex items-center gap-3">
                                    <Avatar className="h-10 w-10 border shadow-sm">
                                        <AvatarImage src={member.avatar_url || ""} />
                                        <AvatarFallback className="bg-white text-slate-500 font-bold">{member.name[0]}</AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <div className="font-bold text-lg text-slate-800 leading-none mb-1">{member.name}</div>
                                        <Badge variant="outline" className="bg-white text-xs font-normal text-slate-500 border-slate-200">
                                            {member.teams?.name}
                                        </Badge>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="p-0">
                                {myEvents.length > 0 ? (
                                    <div className="divide-y divide-slate-50">
                                        {myEvents.map((event) => {
                                            const myAttendance = attendances?.find(
                                                a => a.event_id === event.id && a.member_id === member.id
                                            );
                                            const currentStatus = myAttendance?.status || ATTENDANCE_STATUS.UNDECIDED;
                                            const currentNote = myAttendance?.note || "";

                                            return (
                                                <div key={event.id} className="p-5 flex flex-col gap-4 hover:bg-slate-50/30 transition-colors">
                                                    <div className="flex gap-4 items-center">
                                                        <div className="flex-shrink-0 text-center bg-blue-50 text-blue-700 rounded-xl px-3 py-2 h-fit border border-blue-100">
                                                            <div className="text-sm font-bold leading-none">{format(new Date(event.start_at), "M/d", { locale: ja })}</div>
                                                            <div className="text-[10px] opacity-70 mt-0.5">{format(new Date(event.start_at), "E", { locale: ja })}</div>
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-bold text-base text-slate-800 mb-1 truncate">{event.title}</div>
                                                            <div className="text-xs text-slate-500 font-medium">
                                                                {format(new Date(event.start_at), "HH:mm")}
                                                                {event.location && ` @ ${event.location}`}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="w-full">
                                                        <AttendanceToggle
                                                            eventId={event.id}
                                                            memberId={member.id}
                                                            initialStatus={currentStatus}
                                                            initialNote={currentNote}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="p-10 text-center text-sm text-slate-400">
                                        予定されているイベントはありません
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}

            </div>
        </div>
    );
}