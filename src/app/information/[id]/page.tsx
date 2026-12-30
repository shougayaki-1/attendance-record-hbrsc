import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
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
import { LazyReadStats } from "./lazy-read-stats";
import { Role, hasRole } from "@/lib/permissions";
import { Database } from "@/types/supabase";
import { env } from "@/env";

export default async function InformationDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const supabaseAdmin = createSupabaseClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false } }
    );

    const { data: info } = await supabase
        .from("announcements")
        .select("*, teams(name, id, owner_id)")
        .eq("id", id)
        .single();

    if (!info) notFound();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const teamData = Array.isArray(info.teams) ? info.teams[0] : (info.teams as any);
    if (!teamData) notFound();

    let userRole: Role = 'general';
    if (teamData.owner_id === user.id) {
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

    const canManage = hasRole(userRole, 'manager');

    const now = new Date();
    const scheduledDate = info.scheduled_at ? new Date(info.scheduled_at) : new Date(info.created_at || now);
    const isScheduled = scheduledDate > now;

    if (isScheduled && !canManage) notFound();

    // --- 集計ロジックの修正 ---
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let targetUsers: any[] = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let readRecords: any[] = [];

    // 1. 対象となる全ユーザーIDを収集 (Setで重複排除)
    const targetUserIds = new Set<string>();

    // A. チームオーナー
    if (info.teams && !Array.isArray(info.teams) && info.teams.owner_id) {
        targetUserIds.add(info.teams.owner_id);
    }

    // B. チーム管理者・スタッフ
    const { data: admins } = await supabaseAdmin
        .from("team_admins")
        .select("user_id")
        .eq("team_id", info.team_id);
    admins?.forEach(a => targetUserIds.add(a.user_id));

    // C. メンバーの保護者 (有効なメンバーのみ)
    const { data: members } = await supabaseAdmin
        .from("members")
        .select("family_id")
        .eq("team_id", info.team_id)
        .eq("status", "active");

    const familyIds = members?.map(m => m.family_id).filter(Boolean) as string[];

    if (familyIds.length > 0) {
        const { data: families } = await supabaseAdmin
            .from("family_users")
            .select("user_id")
            .in("family_id", familyIds);
        families?.forEach(f => targetUserIds.add(f.user_id));
    }

    // 2. ユーザー情報を一括取得
    if (targetUserIds.size > 0) {
        const { data: users } = await supabaseAdmin
            .from("profiles")
            .select("id, name, email, avatar_url")
            .in("id", Array.from(targetUserIds));

        targetUsers = users || [];
    }

    // 3. 既読データを取得
    const { data: reads } = await supabaseAdmin
        .from("announcement_reads")
        .select("user_id, read_at")
        .eq("announcement_id", id);

    readRecords = reads || [];
    // ------------------------

    const announcementForEdit = {
        id: info.id,
        title: info.title,
        content: info.content,
        importance: info.importance || "normal",
        scheduled_at: info.scheduled_at || undefined,
        created_at: info.created_at || new Date().toISOString()
    };

    return (
        <div className="max-w-3xl mx-auto space-y-6 p-4 md:p-8">
            <MarkReadTrigger id={id} />

            <div className="flex justify-between items-center">
                <Button variant="ghost" asChild className="-ml-2 text-slate-500 hover:text-primary rounded-xl">
                    <Link href="/information"><ArrowLeft className="h-4 w-4 mr-1" /> 一覧に戻る</Link>
                </Button>
                {canManage && (
                    <div className="flex gap-2">
                        <EditAnnouncementDialog announcement={announcementForEdit} />
                        <DeleteAnnouncementButton id={id} />
                    </div>
                )}
            </div>

            <Card className="border-0 shadow-soft rounded-2xl overflow-hidden bg-white">
                <CardHeader className="border-b bg-slate-50/50 pb-4 px-6 pt-6">
                    {/* flex-wrap でスマホ対応 */}
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                        <Badge variant="outline" className="bg-white border-slate-200">{teamData.name}</Badge>
                        <span className="text-sm text-slate-500">{format(scheduledDate, "yyyy年M月d日(E) HH:mm", { locale: ja })}</span>
                        {isScheduled && <Badge variant="outline" className="text-orange-600 border-orange-200 bg-orange-50 gap-1"><CalendarClock className="h-3 w-3" /> 予約中</Badge>}
                        {info.importance === "high" && <Badge variant="destructive" className="gap-1 bg-red-500 hover:bg-red-600 border-none"><AlertCircle className="h-3 w-3" /> 重要</Badge>}
                    </div>
                    <CardTitle className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug break-words">{info.title}</CardTitle>
                </CardHeader>

                <CardContent className="p-6 sm:p-8 min-h-[200px]">
                    <LinkifiedText content={info.content} />
                </CardContent>

                <CardFooter className="bg-slate-50 p-4 text-center text-xs text-slate-400 justify-center font-mono">
                    ID: {info.id.slice(0, 8)}...
                </CardFooter>
            </Card>

            <div className="mt-8">
                <LazyReadStats targetUsers={targetUsers} readRecords={readRecords} teamId={info.team_id} />
            </div>
        </div>
    );
}