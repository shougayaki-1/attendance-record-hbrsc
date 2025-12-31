import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { ArrowLeft, CalendarClock, AlertCircle } from "lucide-react";
import { MarkReadTrigger } from "./mark-read-trigger";
import { DeleteAnnouncementButton } from "./delete-button";
import { EditAnnouncementDialog } from "./edit-announcement-dialog";
import { LinkifiedText } from "@/components/linkified-text";

export default async function InformationDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: info } = await supabase
        .from("announcements")
        .select("*, teams(name, id)")
        .eq("id", id)
        .single();

    if (!info) notFound();

    // 権限チェック
    const { data: adminRole } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", info.team_id)
        .eq("user_id", user.id)
        .single();
    const isManager = !!adminRole;

    // ★追加: 予約投稿のアクセス制御
    const now = new Date();
    const scheduledDate = info.scheduled_at ? new Date(info.scheduled_at) : new Date(info.created_at);
    const isScheduled = scheduledDate > now;

    if (isScheduled && !isManager) {
        notFound();
    }

    return (
        <div className="max-w-3xl mx-auto space-y-6 p-4 md:p-8">
            <MarkReadTrigger id={id} />

            <div className="flex justify-between items-center">
                <Button variant="ghost" asChild className="-ml-2 text-slate-500 hover:text-primary rounded-xl">
                    <Link href="/information">
                        <ArrowLeft className="h-4 w-4 mr-1" />
                        一覧に戻る
                    </Link>
                </Button>

                {isManager && (
                    <div className="flex gap-2">
                        <EditAnnouncementDialog announcement={info} />
                        <DeleteAnnouncementButton id={id} />
                    </div>
                )}
            </div>

            <Card className="border-0 shadow-soft rounded-2xl overflow-hidden">
                <CardHeader className="border-b bg-slate-50/50 pb-4 px-6 pt-6">
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                        <Badge variant="outline" className="bg-white border-slate-200">
                            {(info.teams as any).name}
                        </Badge>
                        <span className="text-sm text-slate-500">
                            {format(scheduledDate, "yyyy年M月d日(E) HH:mm", { locale: ja })}
                        </span>

                        {/* ★追加: 予約中バッジ */}
                        {isScheduled && (
                            <Badge variant="outline" className="text-orange-600 border-orange-200 bg-orange-50 gap-1">
                                <CalendarClock className="h-3 w-3" /> 予約中
                            </Badge>
                        )}

                        {info.importance === "high" && (
                            <Badge variant="destructive" className="gap-1 bg-red-500 hover:bg-red-600 border-none">
                                <AlertCircle className="h-3 w-3" /> 重要
                            </Badge>
                        )}
                    </div>
                    <CardTitle className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                        {info.title}
                    </CardTitle>
                </CardHeader>

                <CardContent className="p-6 sm:p-8 min-h-[200px]">
                    <LinkifiedText content={info.content} />
                </CardContent>

                <CardFooter className="bg-slate-50 p-4 text-center text-xs text-slate-400 justify-center font-mono">
                    ID: {info.id.slice(0, 8)}...
                </CardFooter>
            </Card>
        </div>
    );
}