import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, AlertCircle, ChevronRight, Bell, CalendarClock } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type Props = {
    announcement: any;
    currentUserId: string;
};

export function AnnouncementCard({ announcement: info, currentUserId }: Props) {
    const myRead = info.announcement_reads?.find((r: any) => r.user_id === currentUserId);
    const isRead = !!myRead;
    const isImportant = info.importance === "high";

    // ★追加: 予約投稿判定
    // scheduled_at が存在し、かつ現在時刻より未来であれば「予約中」
    const now = new Date();
    const scheduledDate = info.scheduled_at ? new Date(info.scheduled_at) : new Date(info.created_at);
    const isScheduled = scheduledDate > now;

    const borderClass = isScheduled
        ? "border-l-4 border-l-slate-300 bg-slate-50 opacity-70" // 予約中: 薄いグレー
        : isImportant
            ? "border-l-4 border-l-red-500 bg-red-50/10"
            : isRead
                ? "border-l-4 border-l-slate-200 opacity-80"
                : "border-l-4 border-l-primary bg-white";

    return (
        <Link href={`/information/${info.id}`} className="block group w-full">
            <Card className={`border-0 shadow-soft rounded-xl transition-all hover:shadow-md active:scale-[0.99] overflow-hidden ${borderClass} w-full`}>
                <CardContent className="p-4 flex gap-4 items-start w-full">

                    {/* アイコン部分 */}
                    <div className={`mt-1 p-2 rounded-full flex-shrink-0 ${isScheduled ? 'bg-slate-200 text-slate-500' :
                            isImportant ? 'bg-red-100 text-red-600' :
                                isRead ? 'bg-slate-100 text-slate-400' :
                                    'bg-primary-light text-primary'
                        }`}>
                        {isScheduled ? <CalendarClock size={20} /> :
                            isImportant ? <AlertCircle size={20} /> :
                                <Bell size={20} />}
                    </div>

                    <div className="space-y-1 flex-1 min-w-0">
                        {/* ヘッダー情報 */}
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                            <div className="flex items-center gap-1.5 px-2 py-0.5 bg-slate-50 rounded-full border border-slate-100 max-w-[120px]">
                                <Avatar className="w-4 h-4 flex-shrink-0">
                                    <AvatarImage src={info.teams?.logo_url} />
                                    <AvatarFallback className="text-[8px]">{info.teams?.name?.[0]}</AvatarFallback>
                                </Avatar>
                                <span className="text-[10px] font-bold text-slate-600 truncate">
                                    {info.teams?.name}
                                </span>
                            </div>

                            <span className="text-xs text-slate-400 font-mono whitespace-nowrap">
                                {/* 予約中の場合は予約時間を表示 */}
                                {format(scheduledDate, "M/d HH:mm", { locale: ja })}
                            </span>

                            {isScheduled && (
                                <Badge variant="outline" className="text-[9px] h-5 px-1.5 border-slate-400 text-slate-500 flex-shrink-0">
                                    予約済み
                                </Badge>
                            )}

                            {!isRead && !isScheduled && (
                                <Badge className="text-[9px] h-5 px-1.5 bg-primary hover:bg-primary border-none shadow-none flex-shrink-0">
                                    NEW
                                </Badge>
                            )}
                        </div>

                        {/* タイトル & 本文 */}
                        <div>
                            <h3 className={`text-sm md:text-base font-bold leading-tight mb-1 truncate ${isRead || isScheduled ? "text-slate-600" : "text-slate-900"}`}>
                                {info.title}
                            </h3>
                            <p className="text-xs text-slate-500 line-clamp-1 break-all">
                                {info.content}
                            </p>
                        </div>
                    </div>

                    <div className="flex-shrink-0 self-center">
                        {isRead ? (
                            <CheckCircle2 className="h-5 w-5 text-slate-300" />
                        ) : (
                            <ChevronRight className="h-5 w-5 text-slate-300 group-hover:text-primary transition-colors" />
                        )}
                    </div>

                </CardContent>
            </Card>
        </Link>
    );
}