"use client";

import { useState } from "react";
import { getArchivableMembers, bulkArchiveMembers } from "@/actions/member-actions";
import { Button } from "@/components/ui/button";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Loader2, AlertCircle, Download } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Props = {
    teamId: string;
};

type ArchivableMember = {
    id: string;
    name: string;
    graduation_year: number | null;
    avatar_url: string | null;
};

export function ArchiveMembersDialog({ teamId }: Props) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [members, setMembers] = useState<ArchivableMember[]>([]);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    const fetchCandidates = async () => {
        setLoading(true);
        setMembers([]);

        const res = await getArchivableMembers(teamId);

        if (res.error) {
            toast.error(res.error);
            setOpen(false);
        } else if (res.members) {
            setMembers(res.members);
            // デフォルトで全員選択
            setSelectedIds(new Set(res.members.map(m => m.id)));
        }
        setLoading(false);
    };

    const handleOpenChange = (isOpen: boolean) => {
        setOpen(isOpen);
        if (isOpen) {
            fetchCandidates();
        }
    };

    const toggleSelection = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedIds(newSet);
    };

    // ★追加: CSVダウンロード
    const handleDownloadCsv = async () => {
        if (members.length === 0) return;

        const Papa = (await import("papaparse")).default;

        // 表示されている候補者全員を出力（選択状態に関わらず候補者リストとして出力）
        const data = members.map(m => ({
            ID: m.id,
            名前: m.name,
            卒業年度: m.graduation_year || "",
        }));

        const csv = Papa.unparse(data);
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        const dateStr = new Date().toISOString().split('T')[0];
        link.setAttribute("download", `archive_candidates_${dateStr}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success("アーカイブ候補者リストをダウンロードしました");
    };

    const handleExecute = async () => {
        if (selectedIds.size === 0) {
            toast.error("メンバーが選択されていません");
            return;
        }

        if (!confirm(`${selectedIds.size}名のメンバーをアーカイブします。よろしいですか？`)) return;

        setProcessing(true);
        const res = await bulkArchiveMembers(teamId, Array.from(selectedIds));
        setProcessing(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success(`${res.count}名をアーカイブしました`);
            setOpen(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button className="w-full h-12 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 shadow-md text-white">
                    <GraduationCap className="mr-2 h-5 w-5" /> 卒業生を一括アーカイブする
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <GraduationCap className="h-6 w-6 text-blue-600" />
                        卒業アーカイブ確認
                    </DialogTitle>
                    <DialogDescription>
                        現在の年度設定に基づき、卒業したと思われるメンバーを検出しました。<br />
                        アーカイブするメンバーを選択してください。
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto py-4 px-1">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                            <Loader2 className="h-8 w-8 animate-spin mb-2" />
                            <p className="text-xs">対象者を検索中...</p>
                        </div>
                    ) : members.length === 0 ? (
                        <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                            <AlertCircle className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                            <p className="text-sm text-slate-500 font-bold">対象となるメンバーはいません</p>
                            <p className="text-xs text-slate-400 mt-1">すべてのメンバーが在学中か、既にアーカイブ済みです。</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <div className="flex justify-between items-center px-2 pb-2 border-b">
                                <span className="text-xs font-bold text-slate-500">対象: {members.length}名</span>
                                {/* ★追加: ダウンロードボタン */}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleDownloadCsv}
                                    className="h-6 text-[10px] text-blue-600 hover:bg-blue-50 px-2"
                                    title="このリストをCSVでダウンロード"
                                >
                                    <Download className="h-3 w-3 mr-1" /> 候補者をDL
                                </Button>
                            </div>
                            {members.map((member) => (
                                <div
                                    key={member.id}
                                    className={cn(
                                        "flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all",
                                        selectedIds.has(member.id)
                                            ? "bg-blue-50 border-blue-200 shadow-sm"
                                            : "bg-white border-slate-100 hover:bg-slate-50"
                                    )}
                                    onClick={() => toggleSelection(member.id)}
                                >
                                    <Checkbox
                                        checked={selectedIds.has(member.id)}
                                        onCheckedChange={() => toggleSelection(member.id)}
                                        className="border-slate-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                                    />
                                    <Avatar className="h-9 w-9 border border-white shadow-sm">
                                        <AvatarImage src={member.avatar_url || ""} />
                                        <AvatarFallback className="bg-slate-200 text-slate-500 text-xs font-bold">{member.name[0]}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                        <div className="font-bold text-sm text-slate-800">{member.name}</div>
                                        <div className="text-[10px] text-slate-400">
                                            {member.graduation_year}年度 卒業
                                        </div>
                                    </div>
                                    <Badge variant="outline" className="text-[10px] bg-white text-slate-500">
                                        卒業済
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <DialogFooter className="border-t pt-4">
                    <Button variant="ghost" onClick={() => setOpen(false)} disabled={processing} className="rounded-xl">
                        キャンセル
                    </Button>
                    <Button
                        onClick={handleExecute}
                        disabled={processing || selectedIds.size === 0 || loading}
                        className="rounded-xl font-bold bg-blue-600 hover:bg-blue-700 w-32"
                    >
                        {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : "実行する"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}