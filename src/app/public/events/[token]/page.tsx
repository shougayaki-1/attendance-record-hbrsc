import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, MapPin, AlignLeft, Info } from "lucide-react";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { PublicAttendanceToggle } from "./public-attendance-toggle";
import { PublicAttendanceList } from "./public-attendance-list";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

function createAdminClient() {
    return createClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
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

    // 2. イベント情報
    const { data: event } = await supabase
        .from("events")
        .select("*, teams(name)")
        .eq("id", tokenData.event_id)
        .single();

    if (!event) notFound();

    // 3. この親の子供（回答対象）を取得
    // emailに一致するメンバー、またはその親の家族に属するメンバー
    const { data: profiles } = await supabase.from("profiles").select("id").eq("email", tokenData.email);
    const userIds = profiles?.map(p => p.id) || [];

    let myChildren: any[] = [];

    // パターンA: メンバー自身のメール
    const { data: directMembers } = await supabase
        .from("members")
        .select("id, name, avatar_url")
        .eq("email", tokenData.email)
        .eq("team_id", event.team_id);

    if (directMembers) myChildren.push(...directMembers);

    // パターンB: 保護者経由
    if (userIds.length > 0) {
        const { data: familyUsers } = await supabase
            .from("family_users")
            .select("family_id")
            .in("user_id", userIds);

        const familyIds = familyUsers?.map(f => f.family_id) || [];

        if (familyIds.length > 0) {
            const { data: familyMembers } = await supabase
                .from("members")
                .select("id, name, avatar_url")
                .in("family_id", familyIds)
                .eq("team_id", event.team_id);

            if (familyMembers) {
                // 重複排除して追加
                familyMembers.forEach(m => {
                    if (!myChildren.some(c => c.id === m.id)) {
                        myChildren.push(m);
                    }
                });
            }
        }
    }

    // 4. 全回答状況
    const { data: attendances } = await supabase
        .from("attendances")
        .select("status, note, member_id, members(name, avatar_url)")
        .eq("event_id", event.id);

    const formattedAttendances = (attendances || []).map((a: any) => ({
        status: a.status,
        note: a.note,
        member: {
            name: a.members?.name || "不明",
            avatar_url: a.members?.avatar_url
        }
    }));

    // 自分の子供の現在の回答を取得
    const myAnswers = new Map();
    attendances?.forEach((a: any) => {
        myAnswers.set(a.member_id, { status: a.status, note: a.note });
    });

    return (
        <div className="space-y-8">
            <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-sm text-blue-800">
                    <p className="font-bold">簡単出欠回答</p>
                    <p className="text-xs mt-1">ログイン不要で出欠を入力できます。このURLを知っている方のみアクセス可能です。</p>
                </div>
            </div>

            {/* イベント詳細 */}
            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <div className="text-xs text-slate-500 font-bold mb-1">{(event.teams as any)?.name}</div>
                    <CardTitle className="text-xl">{event.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center gap-3 text-sm">
                        <Calendar className="h-5 w-5 text-primary" />
                        <span className="font-bold">{format(new Date(event.start_at), "M月d日 (E) HH:mm", { locale: ja })}</span>
                    </div>
                    {event.location && (
                        <div className="flex items-center gap-3 text-sm">
                            <MapPin className="h-5 w-5 text-orange-500" />
                            <span>{event.location}</span>
                        </div>
                    )}
                    {event.description && (
                        <div className="flex items-start gap-3 text-sm mt-2 pt-2 border-t">
                            <AlignLeft className="h-5 w-5 text-slate-400 shrink-0" />
                            <p className="whitespace-pre-wrap text-slate-600 leading-relaxed">{event.description}</p>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* 回答フォーム */}
            {myChildren.length > 0 ? (
                <div className="space-y-4">
                    <h2 className="text-lg font-bold text-slate-800 px-2">あなたの回答</h2>
                    {myChildren.map(child => {
                        const ans = myAnswers.get(child.id) || { status: 'undecided', note: '' };
                        return (
                            <Card key={child.id} className="border-2 border-primary/10 overflow-hidden shadow-sm">
                                <div className="bg-primary/5 px-4 py-3 flex items-center gap-3 border-b border-primary/10">
                                    <Avatar className="h-8 w-8">
                                        <AvatarImage src={child.avatar_url || ""} />
                                        <AvatarFallback>{child.name[0]}</AvatarFallback>
                                    </Avatar>
                                    <span className="font-bold text-sm text-primary">{child.name}</span>
                                </div>
                                <div className="p-4">
                                    <PublicAttendanceToggle
                                        token={token}
                                        memberId={child.id}
                                        initialStatus={ans.status}
                                        initialNote={ans.note}
                                    />
                                </div>
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <div className="p-4 bg-yellow-50 text-yellow-800 rounded-xl text-sm text-center">
                    回答対象となるメンバーが見つかりませんでした。<br />
                    (メールアドレスが一致するメンバー、またはその家族がいません)
                </div>
            )}

            {/* 一覧 */}
            <div className="space-y-4 pt-4 border-t">
                <h2 className="text-lg font-bold text-slate-700 px-2">みんなの回答状況</h2>
                <PublicAttendanceList attendances={formattedAttendances} />
            </div>
        </div>
    );
}