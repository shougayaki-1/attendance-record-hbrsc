"use client";

import { useState } from "react";
import { getArchivableMembers, bulkArchiveMembers, getArchivedMembersForDownload, bulkUnarchiveMembers } from "@/actions/member-actions";
import { Button } from "@/components/ui/button";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Loader2, AlertCircle, Download, Undo2, CheckSquare, Square } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";
import { cn } from "@/lib/utils";
// 未使用のAlert関連を削除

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
    const confirm = useConfirm();
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [members, setMembers] = useState<ArchivableMember[]>([]);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    
    // 実行完了後の状態管理
    const [isCompleted, setIsCompleted] = useState(false);
    const [lastArchivedIds, setLastArchivedIds] = useState<string[]>([]);
    const [archivedCount, setArchivedCount] = useState(0);

    const fetchCandidates = async () => {
        setLoading(true);
        setMembers([]);
        setIsCompleted(false); // リセット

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
        } else {
            // 閉じたときにリセット
            setTimeout(() => {
                setIsCompleted(false);
                setLastArchivedIds([]);
            }, 300);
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

    const toggleSelectAll = () => {
        if (selectedIds.size === members.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(members.map(m => m.id)));
        }
    };

    // CSVダウンロード (候補者リスト)
    const handleDownloadCandidateCsv = async () => {
        if (members.length === 0) return;
        const Papa = (await import("papaparse")).default;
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
        toast.success("候補者リストをダウンロードしました");
    };

    // CSVダウンロード (アーカイブ済みメンバー全件)
    const handleDownloadArchived = async () => {
        const loadingToast = toast.loading("データを準備中...");
        try {
            const res = await getArchivedMembersForDownload(teamId);
            if (res.members && res.members.length > 0) {
                const Papa = (await import("papaparse")).default;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const data = res.members.map((m: any) => ({
                    名前: m.name,
                    卒業年度: m.graduation_year || "",
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    グループ: m.group_members?.map((gm: any) => gm.groups?.name).join(",") || "",
                    ステータス: "アーカイブ"
                }));
                const csv = Papa.unparse(data);
                const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
                const link = document.createElement("a");
                link.href = URL.createObjectURL(blob);
                const dateStr = new Date().toISOString().split('T')[0];
                link.setAttribute("download", `archived_members_${dateStr}.csv`);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                toast.success("アーカイブ済みメンバーをダウンロードしました", { id: loadingToast });
            } else {
                toast.error("アーカイブ済みのメンバーはいません", { id: loadingToast });
            }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("エラーが発生しました", { id: loadingToast });
        }
    };

    const handleExecute = async () => {
        if (selectedIds.size === 0) {
            toast.error("メンバーが選択されていません");
            return;
        }

        if (!(await confirm({
            title: "メンバーのアーカイブ",
            description: `${selectedIds.size}名のメンバーをアーカイブします。よろしいですか？`,
            confirmText: "アーカイブする",
        }))) return;

        setProcessing(true);
        const targetIds = Array.from(selectedIds);
        const res = await bulkArchiveMembers(teamId, targetIds);
        setProcessing(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            // 成功時は完了画面へ
            setLastArchivedIds(targetIds);
            setArchivedCount(res.count || targetIds.length);
            setIsCompleted(true);
            toast.success("アーカイブしました");
        }
    };

    const handleUndo = async () => {
        if (!(await confirm({
            title: "アーカイブの取り消し",
            description: "直前の操作を取り消して、メンバーを復元しますか？",
            confirmText: "復元する",
        }))) return;

        setProcessing(true);
        const res = await bulkUnarchiveMembers(teamId, lastArchivedIds);
        setProcessing(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("復元しました");
            fetchCandidates(); // リストを再取得して初期画面に戻る
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button className="w-full h-12 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 shadow-md text-white">
                    <GraduationCap className="mr-2 h-5 w-5" /> 卒業生を一括アーカイブ
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[550px] max-h-[90vh] flex flex-col">
                
                {isCompleted ? (
                    // --- 完了画面 (Undo可能) ---
                    <div className="py-6 space-y-6 text-center">
                        <div className="flex justify-center">
                            <div className="h-16 w-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
                                <GraduationCap className="h-8 w-8" />
                            </div>
                        </div>
                        <div>
                            <DialogTitle className="text-xl font-bold text-slate-800 mb-2">アーカイブ完了</DialogTitle>
                            <DialogDescription className="text-slate-600">
                                <span className="font-bold text-slate-900">{archivedCount}名</span> のメンバーをアーカイブしました。<br/>
                                メンバーリストからは非表示になります。
                            </DialogDescription>
                        </div>
                        
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                            <div className="text-sm font-bold text-slate-700 mb-2">操作を間違えましたか？</div>
                            <Button 
                                variant="outline" 
                                onClick={handleUndo} 
                                disabled={processing}
                                className="w-full border-amber-200 text-amber-700 hover:bg-amber-50 font-bold"
                            >
                                {processing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Undo2 className="mr-2 h-4 w-4" />}
                                直前の操作を取り消す (ロールバック)
                            </Button>
                        </div>

                        <DialogFooter className="sm:justify-center">
                            <Button onClick={() => setOpen(false)} className="w-full sm:w-auto min-w-[120px] rounded-xl font-bold">
                                閉じる
                            </Button>
                        </DialogFooter>
                    </div>
                ) : (
                    // --- 通常画面 ---
                    <>
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-xl">
                                <GraduationCap className="h-6 w-6 text-blue-600" />
                                卒業アーカイブ整理
                            </DialogTitle>
                            <DialogDescription className="text-sm">
                                設定された卒業年齢を超えたメンバーを自動検出しています。<br />
                                選択したメンバーをアーカイブ（非表示）にします。
                            </DialogDescription>
                        </DialogHeader>

                        {/* アクションバー */}
                        <div className="flex items-center justify-between gap-2 py-2 border-b">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={toggleSelectAll}
                                disabled={loading || members.length === 0}
                                className="text-xs font-bold text-slate-600"
                            >
                                {selectedIds.size === members.length && members.length > 0 ? (
                                    <><CheckSquare className="mr-1.5 h-4 w-4" /> 全解除</>
                                ) : (
                                    <><Square className="mr-1.5 h-4 w-4" /> 全選択</>
                                )}
                            </Button>

                            <div className="flex gap-1">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleDownloadArchived}
                                    className="h-8 text-[10px] gap-1 border-slate-200 text-slate-600"
                                    title="過去にアーカイブしたメンバーを含む全リスト"
                                >
                                    <Download className="h-3 w-3" /> 済リスト
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleDownloadCandidateCsv}
                                    disabled={loading || members.length === 0}
                                    className="h-8 text-[10px] text-blue-600 hover:bg-blue-50 px-2"
                                    title="現在表示されている候補者リスト"
                                >
                                    <Download className="h-3 w-3 mr-1" /> 候補者DL
                                </Button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto py-2 px-1 min-h-[300px]">
                            {loading ? (
                                <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                                    <Loader2 className="h-8 w-8 animate-spin mb-2" />
                                    <p className="text-xs">対象者を検索中...</p>
                                </div>
                            ) : members.length === 0 ? (
                                <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-200 mx-2">
                                    <AlertCircle className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                                    <p className="text-sm text-slate-600 font-bold">アーカイブ対象はいません</p>
                                    <p className="text-xs text-slate-400 mt-1">すべてのメンバーが在学中か、<br/>既にアーカイブ済みです。</p>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center px-2 pb-1">
                                        <span className="text-xs font-bold text-slate-500">
                                            候補者: {members.length}名 (選択中: {selectedIds.size})
                                        </span>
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
                                            <Avatar className="h-10 w-10 border border-white shadow-sm">
                                                <AvatarImage src={member.avatar_url || ""} />
                                                <AvatarFallback className="bg-slate-200 text-slate-500 text-xs font-bold">{member.name[0]}</AvatarFallback>
                                            </Avatar>
                                            <div className="flex-1 min-w-0">
                                                <div className="font-bold text-sm text-slate-800">{member.name}</div>
                                                <div className="text-[10px] text-slate-500">
                                                    {member.graduation_year}年度 卒業予定
                                                </div>
                                            </div>
                                            <Badge variant="secondary" className="text-[10px] bg-slate-100 text-slate-500 border-0">
                                                卒業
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
                                className="rounded-xl font-bold bg-blue-600 hover:bg-blue-700 w-full sm:w-auto min-w-[120px]"
                            >
                                {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : "実行する"}
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}