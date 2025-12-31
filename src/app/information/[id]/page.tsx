import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { ArrowLeft } from "lucide-react";
import { MarkReadTrigger } from "./mark-read-trigger";
import { DeleteAnnouncementButton } from "./delete-button";
import { EditAnnouncementDialog } from "./edit-announcement-dialog"; // ★追加
import { LinkifiedText } from "@/components/linkified-text"; // ★変更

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

    // 管理者権限チェック
    const { data: adminRole } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", info.team_id)
        .eq("user_id", user.id)
        .single();
    const isManager = !!adminRole;

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            <MarkReadTrigger id={id} />

            <div className="flex justify-between items-center">
                <Button variant="ghost" asChild className="-ml-2 text-gray-500">
                    <Link href="/information">
                        <ArrowLeft className="h-4 w-4 mr-1" />
                        一覧に戻る
                    </Link>
                </Button>

                {isManager && (
                    <div className="flex gap-2">
                        {/* ★追加: 編集ボタン */}
                        <EditAnnouncementDialog announcement={info} />
                        <DeleteAnnouncementButton id={id} />
                    </div>
                )}
            </div>

            <Card>
                {/* ... (カードの中身は変更なし) ... */}
                <CardHeader className="border-b bg-slate-50/50 pb-4">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                        <Badge variant="outline" className="bg-white">
                            {(info.teams as any).name}
                        </Badge>
                        <span className="text-sm text-gray-500">
                            {format(new Date(info.created_at), "yyyy年M月d日(E) HH:mm", { locale: ja })}
                        </span>
                        {info.importance === "high" && (
                            <Badge variant="destructive">重要</Badge>
                        )}
                    </div>
                    <CardTitle className="text-xl sm:text-2xl font-bold text-gray-900 leading-snug">
                        {info.title}
                    </CardTitle>
                </CardHeader>

                <CardContent className="p-6 sm:p-8 min-h-[200px]">
                    <div className="prose prose-sm sm:prose-base max-w-none text-gray-800 whitespace-pre-wrap">
                        {info.content}
                    </div>
                    <LinkifiedText content={info.content} />
                </CardContent>

                <CardFooter className="bg-slate-50 p-4 text-center text-xs text-gray-400 justify-center">
                    Information ID: {info.id}
                </CardFooter>
            </Card>
        </div>
    );
}