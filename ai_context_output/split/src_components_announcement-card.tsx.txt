import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, AlertCircle, ChevronRight } from "lucide-react";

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
    const borderClass = isRead
        ? "border-l-4 border-l-slate-200" // 既読: グレー
        : isImportant
            ? "border-l-4 border-l-red-500 bg-red-50/20" // 未読＆重要: 薄い赤背景 + 赤線
            : "border-l-4 border-l-blue-500"; // 未読＆通常: 青線

    const titleClass = isRead ? "text-gray-600 font-normal" : "text-gray-900 font-bold";

    return (
        <Link href={`/information/${info.id}`} className="block group">
            <Card className={`shadow-sm hover:shadow-md transition relative ${borderClass}`}>
                <CardContent className="p-4 flex gap-4 justify-between items-center">

                    <div className="space-y-1 flex-1 min-w-0">
                        {/* ヘッダー情報 */}
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                            <Badge variant="outline" className="bg-white text-[10px] font-normal text-gray-500 px-2 py-0">
                                {(info.teams as any).name}
                            </Badge>

                            <span className="text-xs text-gray-400">
                                {format(new Date(info.created_at), "M/d HH:mm", { locale: ja })}
                            </span>

                            {/* バッジ類 */}
                            {isImportant && (
                                <Badge variant={isRead ? "outline" : "destructive"} className="text-[10px] h-5 px-1.5 gap-1">
                                    <AlertCircle className="h-3 w-3" />
                                    重要
                                </Badge>
                            )}

                            {!isRead && !isImportant && (
                                <Badge className="text-[10px] h-5 px-1.5 bg-blue-600">
                                    NEW
                                </Badge>
                            )}
                        </div>

                        {/* タイトル & 本文 */}
                        <div>
                            <h3 className={`text-base truncate flex items-center gap-2 ${titleClass}`}>
                                {!isRead && (
                                    <span className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${isImportant ? "bg-red-500 animate-pulse" : "bg-blue-500"}`} />
                                )}
                                {info.title}
                            </h3>
                            <p className="text-xs text-gray-500 line-clamp-1 mt-1">
                                {info.content}
                            </p>
                        </div>
                    </div>

                    {/* 右側のアイコンエリア */}
                    <div className="flex-shrink-0 flex items-center text-gray-300">
                        {isRead ? (
                            <div className="flex flex-col items-center gap-1">
                                <CheckCircle2 className="h-5 w-5 text-slate-300" />
                                <span className="text-[10px]">既読</span>
                            </div>
                        ) : (
                            <ChevronRight className="h-5 w-5 group-hover:text-blue-500 transition-colors" />
                        )}
                    </div>

                </CardContent>
            </Card>
        </Link>
    );
}