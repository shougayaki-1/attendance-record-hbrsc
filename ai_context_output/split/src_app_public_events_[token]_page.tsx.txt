import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, AlignLeft, Info, CalendarClock, AlertCircle, Smile, Clock } from "lucide-react";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { PublicAttendanceToggle } from "./public-attendance-toggle";
import { PublicAttendanceList } from "./public-attendance-list";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { safeParseGradeConfig } from "@/lib/type-guards";
import { MemberForList, Team } from "@/types/app";
import { AttachmentList } from "@/components/attachment-list";
import { MarkPublicEventRead } from "@/components/mark-public-event-read";
import { cn } from "@/lib/utils";
import { formatJst, shouldHideTime } from "@/lib/date-utils";
import { Badge } from "@/components/ui/badge";
import { LazyAddToCalendarButton } from "@/components/lazy-add-to-calendar"; // ★修正: 静的インポートに変更
import { env } from "@/env";

// ★削除: dynamic インポート定義を削除
/*
const AddToCalendarButton = dynamic(...)
*/

function createAdminClient() {
    return createClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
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

    const hideTime = shouldHideTime(event.start_at, event.end_at);

    // 3. このメールアドレスに紐づく子供（回答対象）を取得
    let myChildren: any[] = [];

    // --- パターンA: メンバー自身のメール ---
    const { data: directMembers } = await supabase
        .from("members")
        .select("id, name, avatar_url, role, graduation_year")
        .eq("email", tokenData.email)
        .eq("team_id", event.team_id)
        .eq("status", "active");

    if (directMembers) myChildren.push(...directMembers);

    // --- パターンB: アカウント登録済みの保護者経由 ---
    const { data: profiles } = await supabase.from("profiles").select("id").eq("email", tokenData.email);
    const userIds = profiles?.map(p => p.id) || [];

    if (userIds.length > 0) {
        const { data: familyUsers } = await supabase
            .from("family_users")
            .select("family_id")
            .in("user_id", userIds);

        const familyIds = familyUsers?.map(f => f.family_id) || [];

        if (familyIds.length > 0) {
            const { data: familyMembers } = await supabase
                .from("members")
                .select("id, name, avatar_url, role, graduation_year")
                .in("family_id", familyIds)
                .eq("team_id", event.team_id)
                .eq("status", "active");

            if (familyMembers) {
                familyMembers.forEach(m => {
                    if (!myChildren.some(c => c.id === m.id)) {
                        myChildren.push(m);
                    }
                });
            }
        }
    }

    // --- パターンC: ハイブリッド（メールのみ）家族経由 ---
    const { data: familiesWithEmail } = await supabase
        .from("families")
        .select("id")
        .contains("additional_emails", [tokenData.email]);
    
    if (familiesWithEmail && familiesWithEmail.length > 0) {
        const additionalFamilyIds = familiesWithEmail.map(f => f.id);
        
        const { data: additionalMembers } = await supabase
            .from("members")
            .select("id, name, avatar_url, role, graduation_year")
            .in("family_id", additionalFamilyIds)
            .eq("team_id", event.team_id)
            .eq("status", "active");
            
        if (additionalMembers) {
            additionalMembers.forEach(m => {
                if (!myChildren.some(c => c.id === m.id)) {
                    myChildren.push(m);
                }
            });
        }
    }

    // 重複除外
    myChildren = Array.from(new Map(myChildren.map(c => [c.id, c])).values());

    // ターゲット判定フラグを付与
    const childrenWithTargetFlag = await Promise.all(myChildren.map(async (child) => {
        let isTarget = false;
        
        if (child.role && child.role !== 'general') {
            isTarget = true;
        } else {
            const hasGradConfig = event.target_grad_years && event.target_grad_years.length > 0;
            const hasGroupConfig = event.target_group_ids && event.target_group_ids.length > 0;

            if (!hasGradConfig && !hasGroupConfig) {
                isTarget = true;
            } else {
                if (hasGradConfig && child.graduation_year) {
                    if (event.target_grad_years?.includes(child.graduation_year)) isTarget = true;
                }
                if (!isTarget && hasGroupConfig) {
                    const { data: gm } = await supabase.from("group_members").select("group_id").eq("member_id", child.id);
                    const childGroupIds = gm?.map(g => g.group_id) || [];
                    if (childGroupIds.some((gid: string) => event.target_group_ids?.includes(gid))) isTarget = true;
                }
            }
        }
        return { ...child, isTarget };
    }));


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
        supabase.from("event_reads").select("member_id, read_at").eq("event_id", event.id) // read_at追加
    ]);

    const attendances = attendancesRes.data || [];
    // 既読情報をMap化 (日時含む)
    const readMap = new Map<string, string>();
    (readsRes.data || []).forEach(r => {
        if (r.read_at) readMap.set(r.member_id, r.read_at);
    });

    // readMemberIdsの定義
    const readMemberIds = new Set((readsRes.data || []).map(r => r.member_id));

    const myAnswers = new Map();
    attendances.forEach((a: any) => {
        myAnswers.set(a.member_id, { status: a.status, note: a.note });
    });

    const attendanceMap = new Map();
    attendances.forEach((a: any) => {
        attendanceMap.set(a.member_id, a);
    });

    const formattedAttendances = membersForStats.map((member) => {
        const ans = attendanceMap.get(member.id);
        const readAt = readMap.get(member.id);

        const displayUpdatedAt = ans?.updated_at || readAt || null;

        return {
            status: ans?.status || 'undecided',
            note: ans?.note || null,
            updated_at: displayUpdatedAt,
            isRead: !!readAt,
            member: {
                name: member.name,
                avatar_url: member.avatar_url || null,
                graduation_year: member.graduation_year || null,
                teams: member.teams || null,
                role: member.role || null
            }
        };
    });

    // イベントオブジェクトを AddToCalendarButton 用に整形
    const eventForCalendar = {
        title: event.title,
        start_at: event.start_at,
        end_at: event.end_at,
        location: event.location,
        description: event.description
    };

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

            <Card className="border-0 shadow-soft rounded-[2rem] overflow-hidden bg-white">
                <CardHeader className="p-6 md:p-8 pb-0">
                    <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                        <div className="min-w-0 w-full">
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                                <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 font-bold">{teamData.name}</Badge>
                                {event.target_grad_years && event.target_grad_years.length > 0 && (
                                    <Badge variant="secondary" className="text-[10px]">対象限定</Badge>
                                )}
                            </div>
                            <CardTitle className="text-2xl md:text-3xl font-extrabold text-slate-800 leading-tight break-words">{event.title}</CardTitle>
                        </div>
                        <div className="flex gap-2 shrink-0 self-end md:self-auto">
                            {/* ★修正: Wrapperコンポーネントを使用 */}
                            <LazyAddToCalendarButton event={eventForCalendar} />
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-6 md:p-8 space-y-6">
                    <div className="grid gap-4 text-sm md:text-base border-t pt-6">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0"><Clock className="w-5 h-5" /></div>
                            <div>
                                <p className="font-bold text-slate-800">{formatJst(event.start_at, "yyyy年M月d日 (E)")}</p>
                                {!hideTime && (
                                    <p className="text-slate-500 font-medium">
                                        {formatJst(event.start_at, "HH:mm")} {event.end_at && `〜 ${formatJst(event.end_at, "HH:mm")}`}
                                    </p>
                                )}
                            </div>
                        </div>

                        {event.location && (
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600 shrink-0"><MapPin className="w-5 h-5" /></div>
                                <div className="flex-1">
                                    <p className="font-bold text-slate-800">{event.location}</p>
                                    {event.location_url && <a href={event.location_url} target="_blank" className="text-xs text-primary font-bold hover:underline">地図を見る</a>}
                                </div>
                            </div>
                        )}

                        {deadline && (
                            <div className="flex items-center gap-4">
                                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", isDeadlineExpired ? "bg-red-50 text-red-600" : "bg-slate-50 text-slate-500")}>
                                    <CalendarClock className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className={cn("font-bold text-xs", isDeadlineExpired ? "text-red-600" : "text-slate-500")}>回答期限</p>
                                    <p className={cn("font-bold", isDeadlineExpired ? "text-red-700" : "text-slate-800")}>
                                        {format(deadline, "M月d日 (E) HH:mm", { locale: ja })}
                                        {isDeadlineExpired && <span className="ml-2 text-xs text-red-500 font-normal">(終了)</span>}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {event.description && (
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                            <div className="flex items-start gap-3">
                                <AlignLeft className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
                                <p className="whitespace-pre-wrap text-slate-600 leading-relaxed text-sm">{event.description}</p>
                            </div>
                        </div>
                    )}

                    <AttachmentList files={attachments} />
                </CardContent>
            </Card>

            {/* 出欠回答エリア (変更なし) */}
            {childrenWithTargetFlag.length > 0 ? (
                <Card className={cn("rounded-[2rem] shadow-none", isDeadlineExpired && !canAnswer ? "border-slate-200 bg-slate-50" : "border-primary/20 bg-primary/5")}>
                    <CardHeader className="pb-2 px-6 pt-6">
                        <CardTitle className={cn("text-lg flex items-center gap-2 font-bold", isDeadlineExpired && !canAnswer ? "text-slate-500" : "text-primary")}>
                            {isDeadlineExpired && !canAnswer ? <AlertCircle className="w-5 h-5" /> : <Smile className="w-5 h-5" />}
                            出欠回答
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 p-6">
                        {childrenWithTargetFlag.map(child => {
                            const ans = myAnswers.get(child.id) || { status: 'undecided', note: '' };
                            return (
                                <div key={child.id} className={cn("space-y-2", !child.isTarget && "opacity-60 grayscale")}>
                                    <div className="flex items-center gap-2 px-1 font-bold text-slate-600 text-sm">
                                        <Avatar className="w-5 h-5"><AvatarImage src={child.avatar_url || ""} /><AvatarFallback>{child.name[0]}</AvatarFallback></Avatar>
                                        {child.name}
                                        {child.role && child.role !== 'general' && <Badge variant="secondary" className="text-[9px] h-4">Staff</Badge>}
                                        {!child.isTarget && (
                                            <Badge variant="outline" className="text-[10px] h-4 bg-slate-100 text-slate-500 border-slate-200 ml-auto">
                                                対象外
                                            </Badge>
                                        )}
                                        {/* 受付終了表示 */}
                                        {child.isTarget && isDeadlineExpired && !canAnswer && (
                                            <span className="ml-auto text-xs text-red-500 font-bold flex items-center gap-1"><AlertCircle className="w-3 h-3" /> 受付終了</span>
                                        )}
                                    </div>
                                    <PublicAttendanceToggle
                                        token={token}
                                        memberId={child.id}
                                        initialStatus={ans.status}
                                        initialNote={ans.note}
                                        disabled={!canAnswer || !child.isTarget}
                                        disabledMessage={
                                            !child.isTarget 
                                                ? "このイベントの対象ではありません" 
                                                : (!canAnswer ? deadlineMessage : undefined)
                                        }
                                    />
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>
            ) : (
                <div className="p-4 bg-yellow-50 text-yellow-800 rounded-xl text-sm text-center">
                    回答対象となるメンバーが見つかりませんでした。<br />
                    (メールアドレスが一致するメンバー、またはその家族がいません)
                </div>
            )}

            {/* リスト・集計 */}
            <div className="pt-4 border-t">
                <PublicAttendanceList
                    formattedAttendances={formattedAttendances}
                    members={membersForStats}
                    rawAttendances={attendances || []}
                    fMonth={fMonth}
                    fDay={fDay}
                    gradeConfig={gradeConfig}
                    teamCategory={teamCategory}
                    readMemberIds={readMemberIds}
                    responseDeadline={event.response_deadline}
                />
            </div>
        </div>
    );
}