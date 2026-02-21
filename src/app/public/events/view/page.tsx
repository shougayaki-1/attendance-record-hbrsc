import { getPublicEventData } from "@/actions/public-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Clock, AlignLeft, CalendarClock, Smile, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { PublicAttendanceToggle } from "@/components/public-attendance-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PublicAttendanceList } from "@/components/public-attendance-list";
import { LazyAddToCalendarButton } from "@/components/lazy-add-to-calendar";
import { safeParseGradeConfig } from "@/lib/type-guards";
import { cn } from "@/lib/utils";
import { formatJst, shouldHideTime } from "@/lib/date-utils";
import { PublicMember, PublicAttendance } from "@/components/public-attendance-row";

// ★追加
import { MarkPublicEventRead } from "@/components/mark-public-event-read";

export default async function PublicEventViewPage() {
    const data = await getPublicEventData();

    if (!data) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4">
                <p className="text-slate-500 font-bold">セッションが無効です。メールのリンクから再度アクセスしてください。</p>
            </div>
        );
    }

    const { event, member, attendance, allMembers, allAttendances, readMemberIds, eventId, memberId } = data;
    const readMemberIdsSet = new Set(readMemberIds);
    
    const teamData = Array.isArray(event.teams) ? event.teams[0] : event.teams;
    const teamName = teamData?.name || "チーム";
    const teamCategory = teamData?.category || "general";
    const fMonth = teamData?.fiscal_year_start_month || 4;
    const fDay = teamData?.fiscal_year_start_day || 1;
    const gradeConfig = safeParseGradeConfig(teamData?.grade_config);

    const eventDate = new Date(event.start_at);
    const deadline = event.response_deadline ? new Date(event.response_deadline) : null;
    const isDeadlineExpired = deadline ? deadline < new Date() : false;
    const canAnswer = !isDeadlineExpired || event.allow_late_answer || false;
    const hideTime = shouldHideTime(event.start_at, event.end_at);

    const eventForCalendar = {
        title: event.title,
        start_at: event.start_at,
        end_at: event.end_at,
        location: event.location,
        description: event.description
    };

    return (
        <div className="min-h-screen bg-slate-50 py-6 px-3 sm:px-6">
            {/* ★画面を開いた瞬間に既読をつける */}
            <MarkPublicEventRead eventId={eventId} memberId={memberId} />

            <div className="max-w-3xl mx-auto space-y-6">
                
                {/* 1. イベント詳細カード */}
                <Card className="border-0 shadow-soft rounded-[2rem] overflow-hidden bg-white">
                    <CardHeader className="p-6 md:p-8 pb-0">
                        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                            <div className="min-w-0 w-full">
                                <div className="flex flex-wrap items-center gap-2 mb-3">
                                    <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 font-bold">{teamName}</Badge>
                                    {event.target_grad_years && event.target_grad_years.length > 0 && (
                                        <Badge variant="secondary" className="text-[10px]">対象限定</Badge>
                                    )}
                                </div>
                                <CardTitle className="text-2xl md:text-3xl font-extrabold text-slate-800 leading-tight break-words">{event.title}</CardTitle>
                            </div>
                            <div className="flex gap-2 shrink-0 self-end md:self-auto">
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
                    </CardContent>
                </Card>

                {/* 2. 自分の回答フォーム */}
                <Card className={cn("rounded-[2rem] shadow-none", !canAnswer ? "border-slate-200 bg-slate-50" : "border-primary/20 bg-primary/5")}>
                    <CardHeader className="pb-2 px-6 pt-6">
                        <CardTitle className={cn("text-lg flex items-center gap-2 font-bold", !canAnswer ? "text-slate-500" : "text-primary")}>
                            {!canAnswer ? <AlertCircle className="w-5 h-5" /> : <Smile className="w-5 h-5" />}
                            出欠回答
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 p-6">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2 px-1 font-bold text-slate-600 text-sm">
                                <Avatar className="w-5 h-5">
                                    <AvatarImage src={member.avatar_url || ""} />
                                    <AvatarFallback>{member.name?.[0] || "?"}</AvatarFallback>
                                </Avatar>
                                {member.name}
                            </div>

                            <PublicAttendanceToggle
                                initialStatus={attendance.status}
                                initialNote={attendance.note || ""}
                                disabled={!canAnswer}
                                disabledMessage={!canAnswer ? "回答期限を過ぎています。" : undefined}
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* 3. 高機能なチーム出欠リスト */}
                <div className="pt-4">
                    <PublicAttendanceList 
                        members={allMembers as unknown as PublicMember[]}
                        attendances={allAttendances as unknown as PublicAttendance[]}
                        readMemberIds={readMemberIdsSet} // ★既読情報を渡す
                        teamCategory={teamCategory}
                        fMonth={fMonth}
                        fDay={fDay}
                        gradeConfig={gradeConfig}
                        responseDeadline={event.response_deadline}
                        eventTitle={event.title}
                        eventDate={event.start_at}
                    />
                </div>
                
                <div className="text-center text-[10px] text-slate-400 font-mono pt-4">
                    Secure Magic Link Session
                </div>
            </div>
        </div>
    );
}