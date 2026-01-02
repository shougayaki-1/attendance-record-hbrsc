import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js"; // 追加
import { redirect } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { createFamilyAction, deleteFamilyAction, unlinkMemberAction } from "@/actions/family-actions";
import { InviteButton } from "./invite-button";
import { ClaimMemberDialog } from "@/app/family/claim-dialog";
import { Users, Smile, Home, Trash2, Unlink, Crown } from "lucide-react";
import { DeleteAccountSection } from "./delete-account-section";
import { FamilyNameForm } from "./family-name-form";
import { Database } from "@/types/supabase"; // 追加

export default async function FamilySettingsPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 認証チェック後、Adminクライアントを作成してデータ取得に使用
    const supabaseAdmin = createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false } }
    );

    // 自分の所属を確認
    const { data: familyUser } = await supabase.from("family_users").select("family_id, families(id, name, owner_id)").eq("user_id", user.id).single();

    if (!familyUser) {
        return (
            <div className="max-w-2xl mx-auto space-y-8 pb-20 p-4 md:p-8">
                <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
                    <h1 className="text-2xl font-poppins font-extrabold text-slate-800">Family Settings</h1>
                    <p className="text-slate-500 text-sm mt-1">家族グループの設定と管理</p>
                </div>
                <Card className="shadow-soft border-0 rounded-2xl text-center py-10">
                    <CardContent className="flex flex-col items-center gap-4">
                        <div className="bg-primary/10 p-4 rounded-full text-primary">
                            <Home className="h-8 w-8" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-800">家族グループがありません</h2>
                            <p className="text-slate-500 text-sm mt-1">
                                連携を行うには、まずあなたの家族グループを作成する必要があります。
                            </p>
                        </div>
                        <form action={createFamilyAction}>
                            <Button type="submit" className="rounded-xl font-bold bg-primary hover:bg-primary/90 px-8">
                                家族グループを作成する
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const family = familyUser.families as any;
    const isOwner = family.owner_id === user.id;

    // ★修正: Adminクライアントを使用して、家族全員のIDを取得
    const { data: familyUsers } = await supabaseAdmin
        .from("family_users")
        .select("user_id")
        .eq("family_id", family.id);

    const userIds = familyUsers?.map(u => u.user_id) || [];

    let members: any[] = [];
    if (userIds.length > 0) {
        // プロフィール情報も取得
        const { data: profiles } = await supabaseAdmin
            .from("profiles")
            .select("id, name, email, avatar_url")
            .in("id", userIds);
        members = profiles || [];
    }

    // 子供（選手）情報の取得 (Adminクライアントを使用するとより確実)
    const { data: children } = await supabaseAdmin
        .from("members")
        .select("id, name, teams(name)")
        .eq("family_id", family.id);

    return (
        <div className="max-w-2xl mx-auto space-y-8 pb-20 p-4 md:p-8 text-left">
            <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
                <h1 className="text-2xl font-poppins font-extrabold text-slate-800">Settings</h1>
                <p className="text-slate-500 text-sm mt-1">家族グループの設定と管理</p>
            </div>

            {/* 1. 基本設定 */}
            <Card className="shadow-soft border-0 rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg text-slate-800">基本設定</CardTitle>
                    <CardDescription>アプリ内での家族表示名を設定します。</CardDescription>
                </CardHeader>
                <FamilyNameForm familyId={family.id} initialName={family.name || ""} />
            </Card>

            {/* 2. 家族メンバー一覧 */}
            <Card className="shadow-soft border-0 rounded-2xl">
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Users className="h-5 w-5" /></div>
                        <CardTitle className="text-lg text-slate-800">家族メンバー</CardTitle>
                    </div>
                    <CardDescription>このグループに参加している保護者・パートナーです。</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="space-y-3">
                        {members.map((member) => (
                            <div key={member.id} className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-3">
                                    <Avatar className="h-10 w-10 border border-slate-100">
                                        <AvatarImage src={member.avatar_url || ""} />
                                        <AvatarFallback className="bg-slate-100 text-slate-500 font-bold">
                                            {member.name?.[0]}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-sm text-slate-800">{member.name}</span>
                                            {member.id === user.id && <Badge variant="secondary" className="text-[10px] h-5">YOU</Badge>}
                                            {member.id === family.owner_id && (
                                                <Badge variant="outline" className="text-[10px] h-5 border-amber-200 bg-amber-50 text-amber-700 gap-1 pl-1">
                                                    <Crown className="h-3 w-3 fill-amber-700" /> 管理者
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="text-xs text-slate-400">{member.email}</div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="pt-2 border-t border-dashed">
                        <p className="text-xs font-bold text-slate-500 mb-3">新しいメンバーを招待</p>
                        <InviteButton familyId={family.id} />
                    </div>
                </CardContent>
            </Card>

            {/* 3. 子供の連携 */}
            <Card className="shadow-soft border-0 rounded-2xl">
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-green-50 rounded-lg text-green-600"><Smile className="h-5 w-5" /></div>
                        <CardTitle className="text-lg text-slate-800">子供の連携</CardTitle>
                    </div>
                    <CardDescription>チームから発行されたコードを入力して、お子様と連携してください。</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {children && children.length > 0 ? (
                        <div className="space-y-2 border border-slate-100 rounded-xl p-3 bg-slate-50/50">
                            {children.map((child: any) => (
                                <div key={child.id} className="flex justify-between items-center p-3 bg-white rounded-lg shadow-sm border border-slate-100">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-sm text-slate-700">{child.name}</span>
                                        <Badge variant="outline" className="bg-slate-50 text-xs font-normal border-slate-200">
                                            {child.teams?.name}
                                        </Badge>
                                    </div>
                                    <form action={async () => {
                                        "use server";
                                        await unlinkMemberAction(child.id);
                                    }}>
                                        <Button
                                            type="submit"
                                            variant="ghost"
                                            size="sm"
                                            className="h-8 w-8 p-0 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full"
                                            title="連携を解除"
                                        >
                                            <Unlink className="h-4 w-4" />
                                        </Button>
                                    </form>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-6 text-sm text-slate-400 border-2 border-dashed border-slate-100 rounded-xl">
                            まだ連携されているお子様はいません。
                        </div>
                    )}

                    <div className="pt-2">
                        <ClaimMemberDialog />
                    </div>
                </CardContent>
            </Card>

            {/* 4. 家族グループの削除 (Ownerのみ) */}
            {isOwner && (
                <Card className="border border-red-100 bg-white rounded-2xl shadow-none">
                    <CardHeader>
                        <CardTitle className="text-lg text-red-600 flex items-center gap-2">
                            <Trash2 className="h-5 w-5" /> 家族グループの削除
                        </CardTitle>
                        <CardDescription>
                            家族グループを解散します。紐づいている子供のデータも削除されます。
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form action={async () => {
                            "use server";
                            await deleteFamilyAction(family.id);
                        }}>
                            <Button type="submit" variant="outline" className="w-full text-red-600 border-red-200 hover:bg-red-50 font-bold rounded-xl">
                                グループを削除する
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            )}

            <DeleteAccountSection />
        </div>
    );
}