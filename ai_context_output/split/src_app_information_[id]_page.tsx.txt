import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { ArrowLeft, CalendarClock, AlertCircle, Eye } from "lucide-react";
import { MarkReadTrigger } from "./mark-read-trigger";
import { DeleteAnnouncementButton } from "./delete-button";
import { EditAnnouncementDialog } from "./edit-announcement-dialog";
import { LinkifiedText } from "@/components/linkified-text";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Role, hasRole } from "@/lib/permissions";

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
        .select("*, teams(name, id, owner_id)")
        .eq("id", id)
        .single();

    if (!info) notFound();

    // 権限チェック
    let userRole: Role = 'general';
    if (info.teams.owner_id === user.id) {
        userRole = 'owner';
    } else {
        const { data: admin } = await supabase
            .from("team_admins")
            .select("role")
            .eq("team_id", info.team_id)
            .eq("user_id", user.id)
            .single();
        if (admin) userRole = admin.role as Role;
    }

    // ★修正: 編集・削除権限は Manager 以上
    const canManage = hasRole(userRole, 'manager');

    // ★修正: 予約投稿の閲覧ガード
    // Manager権限がない場合、未来の投稿は見せない
    const now = new Date();
    const scheduledDate = info.scheduled_at ? new Date(info.scheduled_at) : new Date(info.created_at);
    const isScheduled = scheduledDate > now;

    if (isScheduled && !canManage) notFound();

    const { data: readUsers } = await supabase
        .from("announcement_reads")
        .select("read_at, users:profiles(name, email)")
        .eq("announcement_id", id);

    return (
        <div className="max-w-3xl mx-auto space-y-6 p-4 md:p-8">
            <MarkReadTrigger id={id} />

            <div className="flex justify-between items-center">
                <Button variant="ghost" asChild className="-ml-2 text-slate-500 hover:text-primary rounded-xl">
                    <Link href="/information"><ArrowLeft className="h-4 w-4 mr-1" /> 一覧に戻る</Link>
                </Button>
                {canManage && (
                    <div className="flex gap-2">
                        <EditAnnouncementDialog announcement={info} />
                        <DeleteAnnouncementButton id={id} />
                    </div>
                )}
            </div>

            <Card className="border-0 shadow-soft rounded-2xl overflow-hidden">
                <CardHeader className="border-b bg-slate-50/50 pb-4 px-6 pt-6">
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                        <Badge variant="outline" className="bg-white border-slate-200">{(info.teams as any).name}</Badge>
                        <span className="text-sm text-slate-500">{format(scheduledDate, "yyyy年M月d日(E) HH:mm", { locale: ja })}</span>
                        {isScheduled && <Badge variant="outline" className="text-orange-600 border-orange-200 bg-orange-50 gap-1"><CalendarClock className="h-3 w-3" /> 予約中</Badge>}
                        {info.importance === "high" && <Badge variant="destructive" className="gap-1 bg-red-500 hover:bg-red-600 border-none"><AlertCircle className="h-3 w-3" /> 重要</Badge>}
                    </div>
                    <CardTitle className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">{info.title}</CardTitle>
                </CardHeader>

                <CardContent className="p-6 sm:p-8 min-h-[200px]">
                    <LinkifiedText content={info.content} />
                </CardContent>

                <CardFooter className="bg-slate-50 p-4 text-center text-xs text-slate-400 justify-center font-mono">
                    ID: {info.id.slice(0, 8)}...
                </CardFooter>
            </Card>

            {/* 既読状況は管理者(Manager以上)のみ表示 */}
            {canManage && (
                <Card className="border-0 shadow-soft rounded-2xl overflow-hidden mt-6">
                    <CardHeader className="border-b bg-slate-50/50 pb-4 px-6 pt-6 flex flex-row items-center justify-between">
                        <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <Eye className="h-5 w-5 text-slate-400" />
                            既読状況 ({readUsers?.length || 0})
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        {readUsers && readUsers.length > 0 ? (
                            <ul className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
                                {readUsers.map((r: any) => (
                                    <li key={r.users?.email} className="flex items-center justify-between p-4">
                                        <div className="flex items-center gap-3">
                                            <Avatar className="h-8 w-8"><AvatarFallback className="text-xs bg-slate-100 text-slate-500">{r.users?.name?.[0]}</AvatarFallback></Avatar>
                                            <span className="text-sm font-bold text-slate-700">{r.users?.name}</span>
                                        </div>
                                        <span className="text-[10px] text-slate-400 font-mono">{format(new Date(r.read_at), "M/d HH:mm")}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="p-10 text-center text-sm text-slate-400">まだ誰も読んでいません</p>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}