import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, AlertCircle, ChevronRight, Bell } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type Props = {
    announcement: any;
    currentUserId: string;
};

export function AnnouncementCard({ announcement: info, currentUserId }: Props) {
    // 既読判定
    const myRead = info.announcement_reads?.find((r: any) => r.user_id === currentUserId);
    const isRead = !!myRead;
    const isImportant = info.importance === "high";

    // デザイン判定
    const borderClass = isImportant
        ? "border-l-4 border-l-red-500 bg-red-50/10"
        : isRead
            ? "border-l-4 border-l-slate-200 opacity-80"
            : "border-l-4 border-l-primary bg-white";

    return (
        <Link href={`/information/${info.id}`} className="block group">
            <Card className={`border-0 shadow-soft rounded-xl transition-all hover:shadow-md active:scale-[0.99] overflow-hidden ${borderClass}`}>
                <CardContent className="p-4 flex gap-4 items-start">

                    {/* アイコン部分 */}
                    <div className={`mt-1 p-2 rounded-full ${isImportant ? 'bg-red-100 text-red-600' : isRead ? 'bg-slate-100 text-slate-400' : 'bg-primary-light text-primary'}`}>
                        {isImportant ? <AlertCircle size={20} /> : <Bell size={20} />}
                    </div>

                    <div className="space-y-1 flex-1 min-w-0">
                        {/* ヘッダー情報 */}
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                            {/* チームロゴ表示 */}
                            <div className="flex items-center gap-1.5 px-2 py-0.5 bg-slate-50 rounded-full border border-slate-100">
                                <Avatar className="w-4 h-4">
                                    <AvatarImage src={info.teams?.logo_url} />
                                    <AvatarFallback className="text-[8px]">{info.teams?.name[0]}</AvatarFallback>
                                </Avatar>
                                <span className="text-[10px] font-bold text-slate-600 truncate max-w-[100px]">
                                    {info.teams?.name}
                                </span>
                            </div>

                            <span className="text-xs text-slate-400 font-mono">
                                {format(new Date(info.created_at), "M/d HH:mm", { locale: ja })}
                            </span>

                            {!isRead && (
                                <Badge className="text-[9px] h-5 px-1.5 bg-primary hover:bg-primary border-none shadow-none">
                                    NEW
                                </Badge>
                            )}
                        </div>

                        {/* タイトル & 本文 */}
                        <div>
                            <h3 className={`text-sm md:text-base font-bold leading-tight mb-1 ${isRead ? "text-slate-600" : "text-slate-900"}`}>
                                {info.title}
                            </h3>
                            <p className="text-xs text-slate-500 line-clamp-1">
                                {info.content}
                            </p>
                        </div>
                    </div>

                    {/* 右側のアイコン */}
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