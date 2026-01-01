import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { updateFamilyNameAction, createFamilyAction, deleteFamilyAction, unlinkMemberAction } from "@/actions/family-actions"; // ★追加
import { InviteButton } from "./invite-button";
import { ClaimMemberDialog } from "@/app/family/claim-dialog";
import { Users, Smile, Home, Trash2, Unlink } from "lucide-react"; // Unlink追加
import { DeleteAccountSection } from "./delete-account-section";

export default async function FamilySettingsPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: familyUser } = await supabase.from("family_users").select("family_id, families(id, name, owner_id)").eq("user_id", user.id).single();

    if (!familyUser) {
        // ... (未作成時の表示: 変更なし) ...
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
    const { data: members } = await supabase.from("family_users").select("user_id").eq("family_id", family.id);
    const { data: children } = await supabase.from("members").select("id, name, teams(name)").eq("family_id", family.id);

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
                <form action={updateFamilyNameAction}>
                    <CardContent>
                        <input type="hidden" name="familyId" value={family.id} />
                        <div className="space-y-2">
                            <Label>家族名</Label>
                            <Input name="name" defaultValue={family.name} placeholder="例: 佐藤家" className="rounded-xl h-11" />
                        </div>
                    </CardContent>
                    <CardFooter className="bg-slate-50/50 rounded-b-2xl p-4 flex justify-end">
                        <Button type="submit" className="bg-primary hover:bg-primary/90 font-bold rounded-xl px-6">保存する</Button>
                    </CardFooter>
                </form>
            </Card>

            {/* 2. 子供の連携 */}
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
                                    {/* ★追加: 連携解除ボタン */}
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

            {/* 3. 家族の招待 */}
            <Card className="shadow-soft border-0 rounded-2xl">
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Users className="h-5 w-5" /></div>
                        <CardTitle className="text-lg text-slate-800">家族を招待</CardTitle>
                    </div>
                    <CardDescription>パートナーを招待し、予定を共有します。</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="text-sm bg-blue-50 text-primary p-3 rounded-xl border border-blue-100">
                        現在の保護者メンバー: <strong>{members?.length}名</strong>
                    </div>
                    <InviteButton familyId={family.id} />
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