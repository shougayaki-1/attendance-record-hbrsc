import { createTeam } from "../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
    CardFooter,
} from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import Link from "next/link"; // ★追加: 1行目あたりに


export default function CreateTeamPage() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
            <Card className="w-full max-w-lg">
                <CardHeader>
                    <CardTitle>チームを新規作成</CardTitle>
                    <CardDescription>
                        チーム名とカテゴリを設定してください。<br />
                        あなたは自動的に「管理者（Owner）」になります。
                    </CardDescription>
                </CardHeader>

                {/* Server Actionを呼び出すフォーム */}
                <form action={createTeam}>
                    <CardContent className="space-y-4">

                        {/* チーム名入力 */}
                        <div className="space-y-2">
                            <Label htmlFor="name">チーム名</Label>
                            <Input
                                id="name"
                                name="name"
                                placeholder="例: ホワイトベアーズ, ○○小学校PTA"
                                required
                            />
                        </div>

                        {/* カテゴリ選択 */}
                        <div className="space-y-2">
                            <Label htmlFor="category">チームの種類</Label>
                            <Select name="category" required defaultValue="school">
                                <SelectTrigger>
                                    <SelectValue placeholder="選択してください" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="school">
                                        学校・学年あり (例: スポ少, 部活)
                                    </SelectItem>
                                    <SelectItem value="general">
                                        一般・社会人 (学年管理なし)
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-gray-500">
                                ※「学校」を選ぶと、メンバーごとに「卒業年度（学年）」を管理できます。
                            </p>
                        </div>

                    </CardContent>

                    <CardFooter className="flex justify-between">
                        <Button variant="ghost" type="button" asChild>
                            <Link href="/">キャンセル</Link>
                        </Button>
                        <Button type="submit">作成する</Button>
                    </CardFooter>
                </form>
            </Card>
        </div>
    );
}