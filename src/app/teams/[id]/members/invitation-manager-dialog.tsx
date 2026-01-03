"use client";

import { useState } from "react";
import { cancelInvitation } from "@/actions/member-invite-actions";
import { sendBatchMailViaGas } from "@/actions/gas-actions"; // GASアクション
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Mail, Trash2, Copy, Loader2, Link as LinkIcon, Check, Printer, Infinity as InfinityIcon, Send, Share2, ClipboardList } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { generateInvitationPdf } from "@/lib/pdf-generator";

export type InvitationData = {
    id: string;
    email: string | null;
    code: string | null;
    role: string | null;
    expires_at: string;
    target_names: string;
    token: string;
};

type Props = {
    teamId: string;
    teamName: string;
    invitations: InvitationData[];
};

export function InvitationManagerDialog({ teamId, teamName, invitations }: Props) {
    const [open, setOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    
    // PDF処理中のID (個別)
    const [processingId, setProcessingId] = useState<string | null>(null);
    // PDF処理中 (一括)
    const [isBulkPdfProcessing, setIsBulkPdfProcessing] = useState(false);
    // GAS送信中
    const [isSendingGas, setIsSendingGas] = useState(false);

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
            `うまく開かない場合は、アプリで以下のコードを入力してください。\n` +
            `連携コード: ${inv.code}\n\n` +
            `有効期限: ${format(new Date(inv.expires_at), "yyyy/MM/dd HH:mm")}`
        );
        window.location.href = `mailto:${inv.email}?subject=${subject}&body=${body}`;
    };

    const handleDelete = async (id: string) => {
        if (!confirm("この招待を取り消しますか？\n招待リンクとコードは無効になります。")) return;
        setIsDeleting(id);
        const res = await cancelInvitation(id, teamId);
        setIsDeleting(null);
        if (res?.error) {
            toast.error(res.error);
        } else {
            toast.success("招待を取り消しました");
        }
    };

    const createPdfData = (items: InvitationData[]) => {
        return items.map(inv => ({
            teamName,
            memberName: inv.target_names || "Guest",
            code: inv.code || "----",
            birthMonth: 0,
            url: `${window.location.origin}/invite/member/${inv.token}`
        }));
    };

    // 一括PDFダウンロード
    const handleBulkDownload = async () => {
        setIsBulkPdfProcessing(true);
        try {
            const pdfData = createPdfData(invitations);
            const doc = await generateInvitationPdf(pdfData);
            doc.save(`${teamName}_invitations_all.pdf`);
            toast.success("一括ダウンロードしました");
        } catch (e) {
            console.error(e);
            toast.error("PDF生成に失敗しました");
        } finally {
            setIsBulkPdfProcessing(false);
        }
    };

    // GAS一括送信
    const handleGasSend = async () => {
        const targetCount = invitations.filter(i => i.email).length;
        if (targetCount === 0) {
            toast.error("メールアドレスが設定された招待がありません");
            return;
        }

        if (!confirm(`【自分用機能】\nGAS経由で ${targetCount} 件のメールを一括送信しますか？\n(あなたのGmail送信済みトレイに残ります)`)) return;

        setIsSendingGas(true);
        try {
            const res = await sendBatchMailViaGas(teamName, invitations, window.location.origin);
            if (res.success) {
                toast.success(`${res.count}件のメール送信をリクエストしました`);
            } else {
                toast.error(res.message);
            }
        } catch (e) {
            toast.error("送信中にエラーが発生しました");
        } finally {
            setIsSendingGas(false);
        }
    };

    // 個別PDF処理 (ダウンロード or シェア)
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
                // シェア非対応ならダウンロードへフォールバック
                doc.save(fileName);
                toast.success("共有に対応していないためダウンロードしました");
            } else {
                // ダウンロードモード
                doc.save(fileName);
                toast.success("ダウンロードしました");
            }
        } catch (e: any) {
            if (e.name !== 'AbortError') {
                console.error(e);
                toast.error("PDF生成または共有に失敗しました");
            }
        } finally {
            setProcessingId(null);
        }
    };

    // リンク一覧コピー
    const handleCopyAllLinks = () => {
        const text = invitations.map(inv => {
            const url = `${window.location.origin}/invite/member/${inv.token}`;
            return `【${inv.target_names} 様】\n${url}\n(コード: ${inv.code})`;
        }).join("\n\n----------------\n\n");

        navigator.clipboard.writeText(text);
        toast.success("全招待リンクをクリップボードにコピーしました");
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
            
            {/* ダイアログ幅を広めに設定 */}
            <DialogContent className="w-[95vw] !max-w-6xl max-h-[90vh] flex flex-col p-6">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-xl">
                        <Mail className="h-6 w-6 text-primary" />
                        招待中のメンバー
                    </DialogTitle>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mt-2 gap-3">
                        <DialogDescription>
                            現在有効な招待の一覧です。
                        </DialogDescription>
                        
                        {invitations.length > 0 && (
                            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="flex-1 sm:flex-none gap-2 h-8 font-bold border-slate-300 text-slate-600"
                                    onClick={handleCopyAllLinks}
                                >
                                    <ClipboardList className="h-4 w-4" />
                                    リンク一覧
                                </Button>

                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="flex-1 sm:flex-none gap-2 h-8 font-bold border-blue-300 text-blue-600 hover:bg-blue-50"
                                    disabled={isSendingGas}
                                    onClick={handleGasSend}
                                >
                                    {isSendingGas ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                    GAS一括送信
                                </Button>

                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="flex-1 sm:flex-none gap-2 h-8 font-bold border-slate-300 text-slate-600"
                                    disabled={isBulkPdfProcessing}
                                    onClick={handleBulkDownload}
                                >
                                    {isBulkPdfProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                                    PDF一括
                                </Button>
                            </div>
                        )}
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-auto border rounded-xl bg-white mt-4 relative">
                    {invitations.length === 0 ? (
                        <div className="text-center py-12 text-slate-400 text-sm">
                            現在、保留中の招待はありません
                        </div>
                    ) : (
                        <Table style={{ minWidth: "900px" }}>
                            <TableHeader className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                                <TableRow>
                                    <TableHead className="w-[30%] min-w-[200px]">送信先 / コード</TableHead>
                                    <TableHead className="w-[25%] min-w-[150px]">対象メンバー</TableHead>
                                    <TableHead className="w-[15%] min-w-[100px]">期限</TableHead>
                                    <TableHead className="w-[30%] min-w-[180px] text-right">操作</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {invitations.map((inv) => (
                                    <TableRow key={inv.id}>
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
                                                    <Badge variant="outline" className="font-mono text-xs bg-slate-50 text-slate-600 border-slate-200">
                                                        {inv.code}
                                                    </Badge>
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
                                                {/* PDFダウンロード */}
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

                                                {/* PDFシェア */}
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

                                                {/* リンクコピー */}
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-9 w-9 text-slate-500 hover:text-green-600 hover:bg-green-50"
                                                    onClick={() => handleCopyLink(inv.token, `link-${inv.id}`)}
                                                    title="招待URLをコピー"
                                                >
                                                    {copiedId === `link-${inv.id}` ? <Check className="h-4 w-4 text-green-600" /> : <LinkIcon className="h-4 w-4" />}
                                                </Button>

                                                {/* 削除 */}
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={!!isDeleting}
                                                    onClick={() => handleDelete(inv.id)}
                                                    className="text-slate-400 hover:text-red-500 hover:bg-red-50 h-9 w-9"
                                                    title="招待を取り消す"
                                                >
                                                    {isDeleting === inv.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}