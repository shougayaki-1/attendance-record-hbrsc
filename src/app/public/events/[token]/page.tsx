import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, MapPin, AlignLeft, Info, CalendarClock, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { PublicAttendanceToggle } from "./public-attendance-toggle";
import { PublicAttendanceList } from "./public-attendance-list";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AttendanceStats } from "@/app/events/[id]/attendance-stats";
import { safeParseGradeConfig } from "@/lib/type-guards";
import { MemberForList, Team } from "@/types/app";
import { AttachmentList } from "@/components/attachment-list";
import { MarkPublicEventRead } from "@/components/mark-public-event-read";
import { cn } from "@/lib/utils";
import { formatJst, shouldHideTime } from "@/lib/date-utils"; // ★追加

function createAdminClient() {
    return createClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false } }
    );
}

export default async function PublicEventPage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const supabase = createAdminClient();

    // 1. トークン検証
    const { data: tokenData } = await supabase
        .from("attendance_tokens")
        .select("event_id, email")
        .eq("token", token)
        .single();

    if (!tokenData) notFound();

    // 2. イベント情報とチーム設定
    const { data: event } = await supabase
        .from("events")
        .select("*, teams(*)")
        .eq("id", tokenData.event_id)
        .single();

    if (!event) notFound();

    const teamData = (Array.isArray(event.teams) ? event.teams[0] : event.teams) as unknown as Team;
    const gradeConfig = safeParseGradeConfig(teamData?.grade_config);
    const fMonth = teamData?.fiscal_year_start_month || 4;
    const fDay = teamData?.fiscal_year_start_day || 1;
    const teamCategory = teamData?.category || "general";

    const now = new Date();
    const deadline = event.response_deadline ? new Date(event.response_deadline) : null;
    const isDeadlineExpired = deadline ? deadline < now : false;
    const canAnswer = !isDeadlineExpired || event.allow_late_answer || false;
    const deadlineMessage = teamData.deadline_message || "回答期限を過ぎました。変更がある場合はコーチへ直接ご連絡ください。";

    const attachments = event.attachments ? (event.attachments as any[]) : [];

    // ★追加: 時間非表示判定
    const hideTime = shouldHideTime(event.start_at, event.end_at);

    // 3. この親の子供（回答対象）を取得
    const { data: profiles } = await supabase.from("profiles").select("id").eq("email", tokenData.email);
    const userIds = profiles?.map(p => p.id) || [];

    let myChildren: any[] = [];

    // パターンA: メンバー自身のメール
    const { data: directMembers } = await supabase
        .from("members")
        .select("id, name, avatar_url")
        .eq("email", tokenData.email)
        .eq("team_id", event.team_id);

    if (directMembers) myChildren.push(...directMembers);

    // パターンB: 保護者経由
    if (userIds.length > 0) {
        const { data: familyUsers } = await supabase
            .from("family_users")
            .select("family_id")
            .in("user_id", userIds);

        const familyIds = familyUsers?.map(f => f.family_id) || [];

        if (familyIds.length > 0) {
            const { data: familyMembers } = await supabase
                .from("members")
                .select("id, name, avatar_url")
                .in("family_id", familyIds)
                .eq("team_id", event.team_id);

            if (familyMembers) {
                familyMembers.forEach(m => {
                    if (!myChildren.some(c => c.id === m.id)) {
                        myChildren.push(m);
                    }
                });
            }
        }
    }

    // 4. 全メンバー (統計用)
    const { data: allMembersRaw } = await supabase
        .from("members")
        .select(`
            id, name, graduation_year, avatar_url, status, role,
            group_members(groups(id, name))
        `)
        .eq("team_id", event.team_id)
        .eq("status", "active");

    const allMembersMap = new Map();
    const membersForStats: MemberForList[] = [];

    (allMembersRaw || []).forEach((m: any) => {
        const formattedMember: MemberForList = {
            ...m,
            teams: { category: teamCategory },
            groups: m.group_members?.map((gm: any) => gm.groups).filter(Boolean) || []
        };
        allMembersMap.set(m.id, formattedMember);

        let isTarget = true;
        if ((event.target_grad_years && event.target_grad_years.length > 0) || (event.target_group_ids && event.target_group_ids.length > 0)) {
            isTarget = false;
            if (event.target_grad_years && m.graduation_year) {
                if (event.target_grad_years.includes(m.graduation_year)) isTarget = true;
            }
            if (!isTarget && event.target_group_ids && m.group_members) {
                const groupIds = m.group_members.map((gm: any) => gm.group_id);
                if (groupIds.some((gid: string) => event.target_group_ids!.includes(gid))) isTarget = true;
            }
        }

        if (isTarget) {
            membersForStats.push(formattedMember);
        }
    });

    // 5. 回答と既読の取得
    const [attendancesRes, readsRes] = await Promise.all([
        supabase.from("attendances").select("*").eq("event_id", event.id),
        supabase.from("event_reads").select("member_id").eq("event_id", event.id)
    ]);

    const attendances = attendancesRes.data || [];
    const readMemberIds = new Set(readsRes.data?.map(r => r.member_id) || []);

    const myAnswers = new Map();
    attendances.forEach((a: any) => {
        myAnswers.set(a.member_id, { status: a.status, note: a.note });
    });

    // リスト表示用マップ (updated_at含む)
    const attendanceMap = new Map();
    attendances.forEach((a: any) => {
        attendanceMap.set(a.member_id, a);
    });

    const formattedAttendances = membersForStats.map((member) => {
        const ans = attendanceMap.get(member.id);
        return {
            status: ans?.status || 'undecided',
            note: ans?.note || null,
            updated_at: ans?.updated_at || null,
            isRead: readMemberIds.has(member.id),
            member: {
                name: member.name,
                avatar_url: member.avatar_url || null,
                graduation_year: member.graduation_year || null,
                teams: member.teams || null,
                role: member.role || null
            }
        };
    });

    return (
        <div className="space-y-8">
            <MarkPublicEventRead token={token} />

            <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-sm text-blue-800">
                    <p className="font-bold">簡単出欠回答</p>
                    <p className="text-xs mt-1">ログイン不要で出欠を入力できます。このURLを知っている方のみアクセス可能です。</p>
                </div>
            </div>

            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <div className="text-xs text-slate-500 font-bold mb-1">{teamData.name}</div>
                    <CardTitle className="text-xl">{event.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center gap-3 text-sm">
                        <Calendar className="h-5 w-5 text-primary" />
                        <div className="font-bold">
                            {formatJst(event.start_at, "M月d日 (E)")}
                            {/* ★修正: 時間表示制御 */}
                            {!hideTime && (
                                <span className="ml-2">
                                    {formatJst(event.start_at, "HH:mm")}
                                </span>
                            )}
                        </div>
                    </div>
                    {event.location && (
                        <div className="flex items-center gap-3 text-sm">
                            <MapPin className="h-5 w-5 text-orange-500" />
                            <span>{event.location}</span>
                        </div>
                    )}
                    {deadline && (
                        <div className="flex items-center gap-3 text-sm">
                            <CalendarClock className={cn("h-5 w-5", isDeadlineExpired ? "text-red-500" : "text-slate-500")} />
                            <span className={cn("font-bold", isDeadlineExpired ? "text-red-600" : "text-slate-600")}>
                                期限: {format(deadline, "M月d日 HH:mm", { locale: ja })}
                                {isDeadlineExpired && " (終了)"}
                            </span>
                        </div>
                    )}

                    {event.description && (
                        <div className="flex items-start gap-3 text-sm mt-2 pt-2 border-t">
                            <AlignLeft className="h-5 w-5 text-slate-400 shrink-0" />
                            <p className="whitespace-pre-wrap text-slate-600 leading-relaxed">{event.description}</p>
                        </div>
                    )}

                    <AttachmentList files={attachments} />
                </CardContent>
            </Card>

            {myChildren.length > 0 ? (
                <div className="space-y-4">
                    <h2 className="text-lg font-bold text-slate-800 px-2">あなたの回答</h2>
                    {myChildren.map(child => {
                        const ans = myAnswers.get(child.id) || { status: 'undecided', note: '' };
                        return (
                            <Card key={child.id} className={cn("border-2 overflow-hidden shadow-sm", isDeadlineExpired && !canAnswer ? "border-slate-200" : "border-primary/10")}>
                                <div className={cn("px-4 py-3 flex items-center gap-3 border-b", isDeadlineExpired && !canAnswer ? "bg-slate-100 border-slate-200" : "bg-primary/5 border-primary/10")}>
                                    <Avatar className="h-8 w-8">
                                        <AvatarImage src={child.avatar_url || ""} />
                                        <AvatarFallback className="bg-white text-slate-500 font-bold">{child.name[0]}</AvatarFallback>
                                    </Avatar>
                                    <span className="font-bold text-sm text-slate-700">{child.name}</span>
                                    {isDeadlineExpired && !canAnswer && <span className="ml-auto text-xs text-red-500 font-bold flex items-center gap-1"><AlertCircle className="w-3 h-3" /> 受付終了</span>}
                                </div>
                                <div className="p-4">
                                    <PublicAttendanceToggle
                                        token={token}
                                        memberId={child.id}
                                        initialStatus={ans.status}
                                        initialNote={ans.note}
                                        disabled={!canAnswer}
                                        disabledMessage={!canAnswer ? deadlineMessage : undefined}
                                    />
                                </div>
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <div className="p-4 bg-yellow-50 text-yellow-800 rounded-xl text-sm text-center">
                    回答対象となるメンバーが見つかりませんでした。<br />
                    (メールアドレスが一致するメンバー、またはその家族がいません)
                </div>
            )}

            <div className="space-y-4 pt-4 border-t">
                <h2 className="text-lg font-bold text-slate-700 px-2">集計レポート</h2>
                <AttendanceStats
                    members={membersForStats}
                    attendances={attendances || []}
                    fMonth={fMonth}
                    fDay={fDay}
                    gradeConfig={gradeConfig}
                    teamCategory={teamCategory}
                    readMemberIds={readMemberIds}
                />
            </div>

            <div className="space-y-4 pt-4 border-t">
                <h2 className="text-lg font-bold text-slate-700 px-2">みんなの回答状況</h2>
                <PublicAttendanceList
                    attendances={formattedAttendances}
                    fMonth={fMonth}
                    fDay={fDay}
                    gradeConfig={gradeConfig}
                    responseDeadline={event.response_deadline}
                />
            </div>
        </div>
    );
}