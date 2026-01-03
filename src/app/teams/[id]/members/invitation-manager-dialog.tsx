"use client";

import { useState } from "react";
import { cancelInvitation } from "@/actions/member-invite-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Mail, Trash2, Copy, Loader2, Link as LinkIcon, Check } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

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
    invitations: InvitationData[];
};

export function InvitationManagerDialog({ teamId, invitations }: Props) {
    const [open, setOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);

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

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="rounded-xl border-slate-200 text-slate-600 hover:text-primary font-bold gap-2">
                    <Mail className="h-4 w-4" />
                    招待管理 ({invitations.length})
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[800px] max-h-[80vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-xl">
                        <Mail className="h-6 w-6 text-primary" />
                        招待中のメンバー
                    </DialogTitle>
                    <DialogDescription>
                        現在有効な招待の一覧です。リンクやコードを再取得できます。
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-auto border rounded-xl bg-white mt-4">
                    {invitations.length === 0 ? (
                        <div className="text-center py-12 text-slate-400 text-sm">
                            現在、保留中の招待はありません
                        </div>
                    ) : (
                        <Table>
                            <TableHeader className="bg-slate-50 sticky top-0 z-10">
                                <TableRow>
                                    <TableHead>送信先 / コード</TableHead>
                                    <TableHead>対象メンバー</TableHead>
                                    <TableHead>期限</TableHead>
                                    <TableHead className="text-right">操作</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {invitations.map((inv) => (
                                    <TableRow key={inv.id}>
                                        <TableCell>
                                            <div className="flex flex-col gap-1.5">
                                                <span className="font-bold text-sm text-slate-800">{inv.email || "メール未指定"}</span>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="font-mono text-xs bg-slate-50 text-slate-600 border-slate-200">
                                                        {inv.code}
                                                    </Badge>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-6 w-6 p-0"
                                                        onClick={() => handleCopyCode(inv.code || "", `code-${inv.id}`)}
                                                        title="コードをコピー"
                                                    >
                                                        {copiedId === `code-${inv.id}` ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3 text-slate-400" />}
                                                    </Button>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm">
                                            <div className="font-medium text-slate-700">{inv.target_names}</div>
                                            {inv.role && inv.role !== 'general' && (
                                                <Badge variant="secondary" className="text-[10px] mt-1">{inv.role}</Badge>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-xs text-slate-500 tabular-nums">
                                            {format(new Date(inv.expires_at), "MM/dd HH:mm")}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-1">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8 gap-1 text-xs"
                                                    onClick={() => handleCopyLink(inv.token, `link-${inv.id}`)}
                                                >
                                                    {copiedId === `link-${inv.id}` ? <Check className="h-3 w-3" /> : <LinkIcon className="h-3 w-3" />}
                                                    リンク
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={!!isDeleting}
                                                    onClick={() => handleDelete(inv.id)}
                                                    className="text-slate-400 hover:text-red-500 h-8 w-8"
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