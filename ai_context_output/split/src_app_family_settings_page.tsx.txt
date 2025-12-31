import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { updateFamilyName } from "./actions";
import { InviteButton } from "./invite-button";
import { ClaimMemberDialog } from "@/app/family/claim-dialog"; // ★追加
import { Users, UserPlus, Smile } from "lucide-react";
import { DeleteAccountSection } from "./delete-account-section";

export default async function FamilySettingsPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: familyUser } = await supabase
        .from("family_users")
        .select("family_id, families(id, name)")
        .eq("user_id", user.id)
        .single();

    if (!familyUser) redirect("/");

    const family = familyUser.families as any;

    // 1. 家族メンバー(大人)の取得
    const { data: members } = await supabase
        .from("family_users")
        .select("user_id")
        .eq("family_id", family.id);

    // 2. ★追加: 連携済みの子供(Members)の取得
    const { data: children } = await supabase
        .from("members")
        .select("id, name, teams(name)")
        .eq("family_id", family.id);

    return (
        <div className="max-w-2xl mx-auto space-y-8 pb-20">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Family Settings</h1>
                <p className="text-gray-500 text-sm">家族グループの設定と管理</p>
            </div>

            {/* 1. 基本設定 */}
            <Card>
                <CardHeader>
                    <CardTitle>基本設定</CardTitle>
                    <CardDescription>アプリ内での家族表示名を設定します。</CardDescription>
                </CardHeader>
                <form action={updateFamilyName}>
                    <CardContent>
                        <input type="hidden" name="familyId" value={family.id} />
                        <div className="space-y-2">
                            <Label>家族名</Label>
                            <Input name="name" defaultValue={family.name} placeholder="例: 佐藤家" />
                        </div>
                    </CardContent>
                    <CardFooter className="bg-slate-50 border-t p-4 flex justify-end">
                        <Button type="submit">保存する</Button>
                    </CardFooter>
                </form>
            </Card>

            {/* 2. ★追加: 子供の連携管理 */}
            <Card>
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <Smile className="h-5 w-5 text-green-600" />
                        <CardTitle>子供の連携</CardTitle>
                    </div>
                    <CardDescription>
                        チームから発行されたコードを入力して、お子様のデータを連携します。
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">

                    {children && children.length > 0 ? (
                        <div className="space-y-2 border rounded-md p-2">
                            {children.map((child: any) => (
                                <div key={child.id} className="flex justify-between items-center p-2 bg-slate-50 rounded">
                                    <span className="font-bold text-sm">{child.name}</span>
                                    <Badge variant="outline" className="bg-white text-xs">
                                        {child.teams.name}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-gray-500">
                            まだ連携されているお子様はいません。
                        </p>
                    )}

                    <div className="pt-2">
                        <ClaimMemberDialog />
                    </div>
                </CardContent>
            </Card>

            {/* 3. 家族(大人)の招待 */}
            <Card>
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <UserPlus className="h-5 w-5 text-blue-600" />
                        <CardTitle>家族を招待</CardTitle>
                    </div>
                    <CardDescription>
                        配偶者やパートナーを招待します。<br />
                        招待されたユーザーは、上記のお子様の予定を共有できます。
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="text-sm bg-blue-50 text-blue-800 p-3 rounded-md">
                        現在の保護者メンバー: <strong>{members?.length}名</strong>
                    </div>
                    <InviteButton familyId={family.id} />
                </CardContent>
            </Card>
            <DeleteAccountSection />
        </div>
    );
}