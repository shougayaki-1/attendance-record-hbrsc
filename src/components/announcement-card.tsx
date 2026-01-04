"use client";

import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, AlertCircle, ChevronRight, Bell, CalendarClock } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AnnouncementWithTeam } from "@/types/app";
import { useState } from "react";
import { markAsRead } from "@/actions/announcement-actions";
import { useRouter } from "next/navigation";

type Props = {
    announcement: AnnouncementWithTeam;
    currentUserId: string;
};

export function AnnouncementCard({ announcement: info, currentUserId }: Props) {
    const router = useRouter();
    // 初期状態: サーバーからのデータで既読かどうか判定
    const initialIsRead = info.announcement_reads?.some((r) => r.user_id === currentUserId);

    // ローカルStateで即時反映を実現
    const [isRead, setIsRead] = useState(initialIsRead);

    const isImportant = info.importance === "high";
    const now = new Date();
    const scheduledDate = info.scheduled_at ? new Date(info.scheduled_at) : new Date(info.created_at || now);
    const isScheduled = scheduledDate > now;

    // クリック時のハンドラ
    const handleClick = () => {
        // 未読かつ予約投稿でない場合のみ既読処理を行う
        if (!isRead && !isScheduled) {
            // 1. 即座に既読にする (Optimistic UI)
            setIsRead(true);

            // 2. バックグラウンドで既読APIを叩く
            // await せずに非同期で実行させることで遷移をブロックしない
            markAsRead(info.id).then(() => {
                // 3. 完了したらルーターをリフレッシュして、全体の未読バッジ等も更新
                // ただし、詳細ページへ遷移した後なので、戻ってきた時のためにリフレッシュ
                router.refresh();
            });
        }
        // ここで return しないことで、Linkのデフォルト遷移が行われる
    };

    const borderClass = isScheduled
        ? "border-l-4 border-l-slate-300 bg-slate-50 opacity-70"
        : isImportant
            ? "border-l-4 border-l-red-500 bg-red-50/10"
            : isRead
                ? "border-l-4 border-l-slate-200 opacity-80"
                : "border-l-4 border-l-primary bg-white";

    return (
        <Link
            href={`/information/${info.id}`}
            className="block group w-full"
            onClick={handleClick} // クリックイベントを追加
            prefetch={true} // プリフェッチを有効にして遷移を高速化
        >
            <Card className={`border-0 shadow-soft rounded-xl transition-all hover:shadow-md active:scale-[0.99] overflow-hidden ${borderClass} w-full`}>
                <CardContent className="p-4 flex gap-4 items-start w-full">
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
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                            <div className="flex items-center gap-1.5 px-2 py-0.5 bg-slate-50 rounded-full border border-slate-100 max-w-[120px]">
                                <Avatar className="w-4 h-4 flex-shrink-0">
                                    <AvatarImage src={info.teams?.logo_url || undefined} />
                                    <AvatarFallback className="text-[8px]">{info.teams?.name?.[0]}</AvatarFallback>
                                </Avatar>
                                <span className="text-[10px] font-bold text-slate-600 truncate">
                                    {info.teams?.name}
                                </span>
                            </div>

                            <span className="text-xs text-slate-400 font-mono whitespace-nowrap">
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