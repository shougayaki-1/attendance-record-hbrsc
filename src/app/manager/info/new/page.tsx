import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { createAnnouncement } from "@/app/information/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";

export default async function CreateInformationPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // ★修正: team_admins テーブル経由で、管理権限のあるチームを取得する
    // (トリガーにより、オーナーも自動的に team_admins に入っているためこれで全羅網できます)
    const { data: teamAdminRecords } = await supabase
        .from("team_admins")
        .select("teams(id, name)")
        .eq("user_id", user.id);

    // データ整形: [ { teams: {id, name} }, ... ] という形を [ {id, name}, ... ] に直す
    const adminTeams = teamAdminRecords?.map((record: any) => record.teams).filter(Boolean) || [];

    if (adminTeams.length === 0) {
        return (
            <div className="p-8 text-center">
                <h2 className="text-xl font-bold text-red-600">権限がありません</h2>
                <p className="text-gray-500">お知らせを作成できるチームの管理者ではありません。</p>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto py-6">
            <Card>
                <CardHeader>
                    <CardTitle>Create Information</CardTitle>
                    <p className="text-sm text-gray-500">
                        チームメンバー全員にお知らせを配信します。
                    </p>
                </CardHeader>

                <form action={createAnnouncement}>
                    <CardContent className="space-y-6">

                        {/* チーム選択 */}
                        <div className="space-y-2">
                            <Label>配信するチーム</Label>
                            <Select name="teamId" required defaultValue={adminTeams[0].id}>
                                <SelectTrigger>
                                    <SelectValue placeholder="チームを選択" />
                                </SelectTrigger>
                                <SelectContent>
                                    {adminTeams.map((team: any) => (
                                        <SelectItem key={team.id} value={team.id}>
                                            {team.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* 重要度 */}
                        <div className="space-y-2">
                            <Label>重要度</Label>
                            <RadioGroup name="importance" defaultValue="normal" className="flex gap-4">
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="normal" id="normal" />
                                    <Label htmlFor="normal" className="font-normal cursor-pointer">通常</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="high" id="high" />
                                    <Label htmlFor="high" className="font-normal cursor-pointer text-red-600">重要</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        {/* タイトル */}
                        <div className="space-y-2">
                            <Label htmlFor="title">タイトル</Label>
                            <Input
                                id="title"
                                name="title"
                                placeholder="例: 今月の予定について"
                                required
                            />
                        </div>

                        {/* 本文 */}
                        <div className="space-y-2">
                            <Label htmlFor="content">本文</Label>
                            <Textarea
                                id="content"
                                name="content"
                                placeholder="詳細を入力してください..."
                                className="min-h-[200px]"
                                required
                            />
                        </div>

                    </CardContent>

                    <CardFooter className="flex justify-end bg-slate-50 p-4">
                        <Button type="submit">配信する</Button>
                    </CardFooter>
                </form>
            </Card>
        </div>
    );
}