"use client";

import { useState } from "react";
import { createAnnouncement } from "@/app/information/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { MarkdownEditor } from "@/components/markdown-editor";
import { Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea"; // ★追加

type Props = {
    teams: { id: string; name: string }[];
};

export function CreateInfoForm({ teams }: Props) {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [content, setContent] = useState("");

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const formData = new FormData(e.currentTarget);
            await createAnnouncement(formData);
        } catch {
            alert("エラーが発生しました");
            setIsSubmitting(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Create Information</CardTitle>
                <p className="text-sm text-gray-500">
                    チームメンバー全員にお知らせを配信します。
                </p>
            </CardHeader>

            <form onSubmit={handleSubmit}>
                <CardContent className="space-y-6">

                    <div className="space-y-2">
                        <Label>配信するチーム</Label>
                        <Select name="teamId" required defaultValue={teams[0]?.id}>
                            <SelectTrigger>
                                <SelectValue placeholder="チームを選択" />
                            </SelectTrigger>
                            <SelectContent>
                                {teams.map((team) => (
                                    <SelectItem key={team.id} value={team.id}>
                                        {team.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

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

                    <div className="space-y-2">
                        <Label htmlFor="title">タイトル</Label>
                        <Input
                            id="title"
                            name="title"
                            placeholder="例: 今月の予定について"
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="content">本文</Label>
                        <Textarea
                            name="content"
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="詳細を入力してください..."
                            className="min-h-[200px]"
                        />
                    </div>

                </CardContent>

                <CardFooter className="flex justify-end bg-slate-50 p-4">
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        配信する
                    </Button>
                </CardFooter>
            </form>
        </Card>
    );
}