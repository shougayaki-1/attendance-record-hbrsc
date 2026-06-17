"use client";

import { useState, useMemo, useOptimistic, startTransition } from "react";
import { cancelInvitation, regenerateAllTeamInvitations, InvitationData } from "@/actions/member-invite-actions";
import { sendBatchMailViaGas } from "@/actions/gas-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Mail, Trash2, Copy, Loader2, Link as LinkIcon, Check, Printer, Infinity as InfinityIcon, Send, Share2, ClipboardList, RefreshCw, Search, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";
import { generateInvitationPdf } from "@/lib/pdf-generator";
import { useRouter } from "next/navigation";

type Props = {
    teamId: string;
    teamName: string;
    invitations: InvitationData[];
};

type InviteOptimisticAction =
    | { type: "delete"; id: string }
    | { type: "regenerate" };

export function InvitationManagerDialog({ teamId, teamName, invitations }: Props) {
    const router = useRouter();
    const confirm = useConfirm();
    const [open, setOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const [processingId, setProcessingId] = useState<string | null>(null);
    const [isBulkPdfProcessing, setIsBulkPdfProcessing] = useState(false);
    const [isSendingGas, setIsSendingGas] = useState(false);

    const [isRegenerateDialogOpen, setIsRegenerateDialogOpen] = useState(false);
    const [regenerateExpiresIn, setRegenerateExpiresIn] = useState("30");
    const [isRegenerating, setIsRegenerating] = useState(false);

    const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [searchQuery, setSearchQuery] = useState("");

    const [optimisticInvitations, setOptimisticInvitations] = useOptimistic(
        invitations,
        (state, action: InviteOptimisticAction) => {
            switch (action.type) {
                case "delete":
                    return state.filter(inv => inv.id !== action.id);
                case "regenerate":
                    return [];
                default:
                    return state;
            }
        }
    );

    const filteredInvitations = useMemo(() => {
        if (!searchQuery) return optimisticInvitations;
        const lowerQuery = searchQuery.toLowerCase();
        return optimisticInvitations.filter(inv =>
            (inv.email && inv.email.toLowerCase().includes(lowerQuery)) ||
            (inv.code && inv.code.toLowerCase().includes(lowerQuery)) ||
            (inv.target_names && inv.target_names.toLowerCase().includes(lowerQuery))
        );
    }, [optimisticInvitations, searchQuery]);

    const selectedInvitations = useMemo(() => {
        return filteredInvitations.filter(inv => selectedIds.has(inv.id));
    }, [filteredInvitations, selectedIds]);

    const toggleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedIds(new Set(filteredInvitations.map(i => i.id)));
        } else {
            setSelectedIds(new Set());
        }
    };

    const toggleSelect = (id: string, checked: boolean) => {
        const newSet = new Set(selectedIds);
        if (checked) {
            newSet.add(id);
        } else {
            newSet.delete(id);
        }
        setSelectedIds(newSet);
    };

    const handleCopyCode = (code: string, id: string) => {
        navigator.clipboard.writeText(code);
        toast.success("連携コードをコピーしました");
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleCopyLink = (token: string, id: string) => {
        const url = `${window.location.origin}/invite/member/${token}`;
        navigator.clipboard.writeText(url);
        toast.success("招待リンクをコピーしました");
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleSendMail = (inv: InvitationData) => {
        if (!inv.email) {
            toast.error("メールアドレスが設定されていません");
            return;
        }
        const url = `${window.location.origin}/invite/member/${inv.token}`;
        const subject = encodeURIComponent(`【${teamName}】アプリ連携の招待`);
        const body = encodeURIComponent(
            `${inv.target_names} 様\n\n` +
            `${teamName} の連絡網・出欠管理アプリ「Attendance」への招待です。\n` +
            `以下のリンクをタップして参加してください。\n\n` +
            `招待リンク: ${url}\n\n` +
            `連携コード: ${inv.code}\n` +
            `認証PIN: ${inv.pin}\n\n` +
            `有効期限: ${format(new Date(inv.expires_at), "yyyy/MM/dd HH:mm")}`
        );
        window.location.href = `mailto:${inv.email}?subject=${subject}&body=${body}`;
    };

    const executeDelete = async () => {
        if (!deleteTargetId) return;
        const targetId = deleteTargetId;

        startTransition(() => {
            setOptimisticInvitations({ type: "delete", id: targetId });
        });

        const newSet = new Set(selectedIds);
        newSet.delete(targetId);
        setSelectedIds(newSet);

        setDeleteTargetId(null);
        toast.success("招待を取り消しました");

        setIsDeleting(true);
        const res = await cancelInvitation(targetId, teamId);
        setIsDeleting(false);

        if (res?.error) {
            toast.error(res.error);
            router.refresh();
        }
    };

    const executeRegenerate = async () => {
        startTransition(() => {
            setOptimisticInvitations({ type: "regenerate" });
        });
        setIsRegenerateDialogOpen(false);
        toast.success("再生成リクエストを送信しました");

        setIsRegenerating(true);
        try {
            const res = await regenerateAllTeamInvitations(teamId, regenerateExpiresIn);
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success(`${res.count}件の招待を再生成しました`);
            }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("エラーが発生しました");
        } finally {
            setIsRegenerating(false);
            router.refresh();
        }
    };

    const createPdfData = (items: InvitationData[]) => {
        return items.map(inv => ({
            teamName,
            memberName: inv.target_names || "Guest",
            code: inv.code || "----",
            pin: inv.pin || "----",
            url: `${window.location.origin}/invite/member/${inv.token}`
        }));
    };

    const handleBulkDownload = async () => {
        if (selectedInvitations.length === 0) return;

        setIsBulkPdfProcessing(true);
        try {
            const pdfData = createPdfData(selectedInvitations);
            const doc = await generateInvitationPdf(pdfData);
            doc.save(`${teamName}_invitations_selected.pdf`);
            toast.success(`${selectedInvitations.length}件のPDFをダウンロードしました`);
        } catch (e) {
            console.error(e);
            toast.error("PDF生成に失敗しました");
        } finally {
            setIsBulkPdfProcessing(false);
        }
    };

    const handleGasSend = async () => {
        if (selectedInvitations.length === 0) return;
        const targetList = selectedInvitations.filter(i => i.email);
        if (targetList.length === 0) {
            toast.error("選択された招待の中にメールアドレス設定済みのものがありません");
            return;
        }
        if (!(await confirm({
            title: "メールの一括送信",
            description: `【自分用機能】\n選択された ${targetList.length} 件のメールを一括送信しますか？\n(あなたのGmail送信済みトレイに残ります)`,
            confirmText: "送信する",
        }))) return;

        setIsSendingGas(true);
        try {
            const res = await sendBatchMailViaGas(teamName, targetList, window.location.origin);
            if (res.success) {
                toast.success(`${res.count}件のメール送信をリクエストしました`);
            } else {
                toast.error(res.message);
            }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("送信中にエラーが発生しました");
        } finally {
            setIsSendingGas(false);
        }
    };

    const handlePdfAction = async (inv: InvitationData, mode: 'download' | 'share') => {
        const procKey = `${inv.id}-${mode}`;
        setProcessingId(procKey);

        try {
            const pdfData = createPdfData([inv]);
            const doc = await generateInvitationPdf(pdfData);
            const safeName = (inv.email || inv.target_names || "invite").replace(/[^a-z0-9]/gi, '_');
            const fileName = `invite_${safeName}.pdf`;

            if (mode === 'share') {
                if (navigator.share && navigator.canShare) {
                    const blob = doc.output('blob');
                    const file = new File([blob], fileName, { type: "application/pdf" });

                    if (navigator.canShare({ files: [file] })) {
                        await navigator.share({
                            title: `${teamName} 招待シート`,
                            text: `${inv.target_names} 様への招待状です。`,
                            files: [file]
                        });
                        toast.success("共有メニューを開きました");
                        return;
                    }
                }
                doc.save(fileName);
                toast.success("共有に対応していないためダウンロードしました");
            } else {
                doc.save(fileName);
                toast.success("ダウンロードしました");
            }
        } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
            if (e.name !== 'AbortError') {
                console.error(e);
                toast.error("PDF生成または共有に失敗しました");
            }
        } finally {
            setProcessingId(null);
        }
    };

    const handleCopyAllLinks = () => {
        if (selectedInvitations.length === 0) return;
        const text = selectedInvitations.map(inv => {
            const url = `${window.location.origin}/invite/member/${inv.token}`;
            return `【${inv.target_names} 様】\n${url}\n(コード: ${inv.code} / PIN: ${inv.pin})`;
        }).join("\n\n----------------\n\n");
        navigator.clipboard.writeText(text);
        toast.success(`${selectedInvitations.length}件のリンクをコピーしました`);
    };

    const renderExpiration = (dateStr: string) => {
        const date = new Date(dateStr);
        if (date.getFullYear() > 2090) {
            return (
                <span className="flex items-center gap-1 text-slate-500 font-bold">
                    <InfinityIcon className="h-3 w-3" /> 無期限
                </span>
            );
        }
        return format(date, "MM/dd HH:mm");
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="rounded-xl border-slate-200 text-slate-600 hover:text-primary font-bold gap-2">
                    <Mail className="h-4 w-4" />
                    招待管理 ({invitations.length})
                </Button>
            </DialogTrigger>

            <DialogContent className="w-full max-w-[95vw] sm:max-w-6xl max-h-[90vh] flex flex-col p-4 sm:p-6 rounded-2xl">
                <DialogHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <DialogTitle className="flex items-center gap-2 text-xl">
                            <Mail className="h-6 w-6 text-primary" />
                            招待中のメンバー
                        </DialogTitle>

                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-amber-600 hover:text-amber-700 hover:bg-amber-50 h-8 text-xs font-bold self-end sm:self-auto"
                            onClick={() => setIsRegenerateDialogOpen(true)}
                            disabled={isRegenerating}
                        >
                            <RefreshCw className="h-3 w-3 mr-1" />
                            全て再生成
                        </Button>

                    </div>

                    <div className="flex flex-col gap-4 mt-2">
                        <div className="relative">
                            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                            <Input
                                placeholder="名前、メール、コードで検索..."
                                className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 w-full"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
                            <DialogDescription>
                                選択: {selectedIds.size} / {filteredInvitations.length} 件
                            </DialogDescription>

                            <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-end">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex-1 sm:flex-none gap-2 h-9 font-bold border-slate-300 text-slate-600"
                                    onClick={handleCopyAllLinks}
                                    disabled={selectedIds.size === 0}
                                >
                                    <ClipboardList className="h-4 w-4" />
                                    リンク一覧
                                </Button>

                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex-1 sm:flex-none gap-2 h-9 font-bold border-blue-300 text-blue-600 hover:bg-blue-50"
                                    disabled={isSendingGas || selectedIds.size === 0}
                                    onClick={handleGasSend}
                                >
                                    {isSendingGas ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                    GAS送信
                                </Button>

                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex-1 sm:flex-none gap-2 h-9 font-bold border-slate-300 text-slate-600"
                                    disabled={isBulkPdfProcessing || selectedIds.size === 0}
                                    onClick={handleBulkDownload}
                                >
                                    {isBulkPdfProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                                    PDF一括
                                </Button>
                            </div>
                        </div>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-auto border rounded-xl bg-white mt-2 relative">
                    {filteredInvitations.length === 0 ? (
                        <div className="text-center py-12 text-slate-400 text-sm">
                            {invitations.length === 0 ? "招待はありません" : "検索条件に一致する招待がありません"}
                        </div>
                    ) : (
                        <Table style={{ minWidth: "950px" }}>
                            <TableHeader className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                                <TableRow>
                                    <TableHead className="w-[50px] text-center">
                                        <Checkbox
                                            checked={selectedIds.size === filteredInvitations.length && filteredInvitations.length > 0}
                                            onCheckedChange={(checked) => toggleSelectAll(!!checked)}
                                            aria-label="Select all"
                                        />
                                    </TableHead>
                                    <TableHead className="w-[30%] min-w-[200px]">送信先 / コード</TableHead>
                                    <TableHead className="w-[25%] min-w-[150px]">対象メンバー</TableHead>
                                    <TableHead className="w-[15%] min-w-[100px]">期限</TableHead>
                                    <TableHead className="w-[25%] min-w-[180px] text-right">操作</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredInvitations.map((inv) => (
                                    <TableRow key={inv.id} data-state={selectedIds.has(inv.id) ? "selected" : undefined}>
                                        <TableCell className="text-center">
                                            <Checkbox
                                                checked={selectedIds.has(inv.id)}
                                                onCheckedChange={(checked) => toggleSelect(inv.id, !!checked)}
                                                aria-label="Select row"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col gap-2">
                                                <div className="flex items-center gap-2 max-w-full">
                                                    <span className="font-bold text-sm text-slate-800 break-all" title={inv.email || ""}>
                                                        {inv.email || "メール未指定"}
                                                    </span>
                                                    {inv.email && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-6 w-6 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded-full shrink-0"
                                                            onClick={() => handleSendMail(inv)}
                                                            title="メールソフトを起動"
                                                        >
                                                            <Send className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <div className="flex flex-col bg-slate-50 border border-slate-200 rounded px-2 py-1">
                                                        <div className="flex gap-2">
                                                            <span className="font-mono text-xs font-bold text-slate-600">{inv.code}</span>
                                                            <span className="text-xs text-slate-300">/</span>
                                                            <span className="font-mono text-xs text-slate-500">PIN: {inv.pin}</span>
                                                        </div>
                                                    </div>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-6 w-6 p-0 text-slate-400 hover:text-primary"
                                                        onClick={() => handleCopyCode(inv.code || "", `code-${inv.id}`)}
                                                        title="コードをコピー"
                                                    >
                                                        {copiedId === `code-${inv.id}` ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3 text-slate-400" />}
                                                    </Button>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm align-top pt-3">
                                            <div className="font-medium text-slate-700 leading-snug">{inv.target_names}</div>
                                            {inv.role && inv.role !== 'general' && (
                                                <Badge variant="secondary" className="text-[10px] mt-1 scale-90 origin-top-left">{inv.role}</Badge>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-xs text-slate-500 tabular-nums align-top pt-3">
                                            {renderExpiration(inv.expires_at)}
                                        </TableCell>
                                        <TableCell className="text-right align-top pt-2">
                                            <div className="flex justify-end gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-9 w-9 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                                                    disabled={!!processingId}
                                                    onClick={() => handlePdfAction(inv, 'download')}
                                                    title="PDFをダウンロード"
                                                >
                                                    {processingId === `${inv.id}-download` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                                                </Button>

                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-9 w-9 text-slate-500 hover:text-orange-600 hover:bg-orange-50"
                                                    disabled={!!processingId}
                                                    onClick={() => handlePdfAction(inv, 'share')}
                                                    title="PDFを共有"
                                                >
                                                    {processingId === `${inv.id}-share` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
                                                </Button>

                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-9 w-9 text-slate-500 hover:text-green-600 hover:bg-green-50"
                                                    onClick={() => handleCopyLink(inv.token, `link-${inv.id}`)}
                                                    title="招待URLをコピー"
                                                >
                                                    {copiedId === `link-${inv.id}` ? <Check className="h-4 w-4 text-green-600" /> : <LinkIcon className="h-4 w-4" />}
                                                </Button>

                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={isDeleting}
                                                    onClick={() => setDeleteTargetId(inv.id)}
                                                    className="text-slate-400 hover:text-red-500 hover:bg-red-50 h-9 w-9"
                                                    title="招待を取り消す"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </div>

                <AlertDialog open={isRegenerateDialogOpen} onOpenChange={setIsRegenerateDialogOpen}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="flex items-center gap-2 text-amber-600">
                                <AlertTriangle className="h-5 w-5" />
                                招待リンクを一括再生成
                            </AlertDialogTitle>
                            <AlertDialogDescription className="text-slate-600">
                                現在リストにある招待、および<span className="font-bold text-black">未連携のメンバー</span>の招待リンクを全て新しく発行します。<br />
                                PINも新しく生成されます。※古いリンクは無効になります。
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <div className="my-4">
                            <Label className="text-xs font-bold text-slate-500 mb-2 block">
                                新しい有効期限
                            </Label>
                            <Select value={regenerateExpiresIn} onValueChange={setRegenerateExpiresIn}>
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1">24時間</SelectItem>
                                    <SelectItem value="7">7日間</SelectItem>
                                    <SelectItem value="30">30日間</SelectItem>
                                    <SelectItem value="forever">無期限</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={isRegenerating}>キャンセル</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={(e: React.MouseEvent) => { // eslint-disable-line @typescript-eslint/no-unused-vars
                                    e.preventDefault();
                                    executeRegenerate();
                                }}
                                disabled={isRegenerating}
                                className="bg-amber-600 hover:bg-amber-700 font-bold"
                            >
                                {isRegenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                再生成する
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>

                <AlertDialog open={!!deleteTargetId} onOpenChange={(open: boolean) => !open && setDeleteTargetId(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="text-red-600 flex items-center gap-2">
                                <Trash2 className="h-5 w-5" />
                                招待を取り消しますか？
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                この招待リンクとコードは無効になり、相手は参加できなくなります。<br />
                                この操作は取り消せません。
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={isDeleting}>キャンセル</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={(e: React.MouseEvent) => { // eslint-disable-line @typescript-eslint/no-unused-vars
                                    e.preventDefault();
                                    executeDelete();
                                }}
                                disabled={isDeleting}
                                className="bg-red-600 hover:bg-red-700 font-bold"
                            >
                                {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "削除する"}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>

            </DialogContent>
        </Dialog>
    );
}