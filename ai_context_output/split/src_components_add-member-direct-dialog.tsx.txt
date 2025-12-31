"use client";

import { useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function AddMemberDirectDialog({ teams, familyId }: { teams: any[], familyId: string }) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const supabase = createClient();

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        const fd = new FormData(e.currentTarget);
        
        const { error } = await supabase.from("members").insert({
            name: fd.get("name"),
            team_id: fd.get("teamId"),
            birth_month: parseInt(fd.get("birthMonth") as string),
            family_id: familyId,
            claim_code: Math.random().toString(36).substring(2, 8).toUpperCase()
        });

        setLoading(false);
        if (error) toast.error("登録に失敗しました");
        else {
            toast.success("登録しました");
            setOpen(false);
            router.refresh();
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="rounded-xl font-bold h-11 border-dashed border-2 hover:bg-slate-50">
                    <Plus className="mr-2 h-4 w-4" /> 新規作成
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader><DialogTitle>新しい子供を登録</DialogTitle></DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="grid gap-2">
                        <Label>名前</Label>
                        <Input name="name" placeholder="山田 太郎" required className="rounded-xl h-11" />
                    </div>
                    <div className="grid gap-2">
                        <Label>所属するチーム</Label>
                        <Select name="teamId" required>
                            <SelectTrigger className="rounded-xl h-11"><SelectValue placeholder="選択してください" /></SelectTrigger>
                            <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-2">
                        <Label>誕生月</Label>
                        <Select name="birthMonth" required defaultValue="4">
                            <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                            <SelectContent>{Array.from({length:12},(_,i)=>i+1).map(m=><SelectItem key={m} value={m.toString()}>{m}月</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={loading} className="w-full rounded-xl h-12 font-bold">
                            {loading && <Loader2 className="animate-spin mr-2" />} 登録する
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}