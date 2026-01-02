"use client";

import { useState, useRef } from "react";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FileDown, FileUp, Loader2, Download, Copy, FileSpreadsheet } from "lucide-react";
import { bulkInsertMembers } from "@/actions/member-invite-actions";
import { toast } from "sonner";
import { Member } from "@/types/app";

type Props = {
    teamId: string;
    members: Member[];
};

// CSVの行データの型定義
type CsvRow = {
    名前?: string;
    name?: string;
    生年月日?: string;
    birthday?: string;
    保護者メール?: string;
    parentEmail?: string;
    email?: string;
    権限?: string;
    role?: string;
    [key: string]: string | undefined; // その他の列を許容
};

export function CsvManager({ teamId, members }: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isImporting, setIsImporting] = useState(false);
    const [inviteResult, setInviteResult] = useState<{ email: string; url: string; names: string[] }[] | null>(null);

    const handleExport = () => {
        const data = members.map(m => ({
            名前: m.name,
            生年月日: "",
            保護者メール: "",
            権限: "general",
            _登録済み誕生月: m.birth_month,
            _連携コード: m.claim_code,
            _連携状態: m.family_id ? "連携済" : "未連携"
        }));
        const csv = Papa.unparse(data);
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.setAttribute("download", `members_export.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success("CSVをダウンロードしました");
    };

    const handleDownloadTemplate = () => {
        const csv = Papa.unparse([
            { 名前: "佐藤 太郎", 生年月日: "2012-04-02", 保護者メール: "sato@example.com", 権限: "coach" },
            { 名前: "佐藤 花子", 生年月日: "2014-05-05", 保護者メール: "sato@example.com", 権限: "" },
        ]);
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.setAttribute("download", "template.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setIsImporting(true);

        Papa.parse<CsvRow>(file, {
            header: true,
            skipEmptyLines: true,
            complete: async (results) => {
                try {
                    const rows = results.data;
                    const validRows = rows.map((row) => {
                        // 日本語/英語カラム名の両対応
                        const name = row["名前"] || row["name"] || "";
                        const birthday = row["生年月日"] || row["birthday"] || "";
                        const email = row["保護者メール"] || row["parentEmail"] || row["email"];
                        const role = row["権限"] || row["role"] || "general";

                        if (!email) return null;

                        return {
                            name: name.trim(),
                            birthday: birthday.trim(),
                            parentEmail: email.trim(),
                            role: role.trim()
                        };
                    }).filter((m): m is { name: string; birthday: string; parentEmail: string; role: string } => m !== null);

                    if (validRows.length === 0) {
                        toast.error("有効なデータが見つかりませんでした");
                        return;
                    }

                    if (confirm(`${validRows.length}行のデータを処理しますか？`)) {
                        const res = await bulkInsertMembers(teamId, validRows, window.location.origin);

                        if (res.success) {
                            toast.success("処理が完了しました");
                            if (res.invites && res.invites.length > 0) {
                                setInviteResult(res.invites);
                            }
                        } else {
                            toast.error(res.message);
                        }
                    }
                } catch (e) {
                    toast.error("予期せぬエラーが発生しました");
                } finally {
                    setIsImporting(false);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                }
            }
        });
    };

    return (
        <>
            <div className="flex gap-2">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" disabled={isImporting} className="rounded-xl border-slate-200 text-slate-600 hover:text-primary font-bold gap-2">
                            {isImporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                            CSV一括登録
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={handleDownloadTemplate} className="cursor-pointer">
                            <Download className="mr-2 h-4 w-4" /> テンプレートDL
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => fileInputRef.current?.click()} className="cursor-pointer">
                            <FileSpreadsheet className="mr-2 h-4 w-4" /> CSVアップロード
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                <Button variant="ghost" onClick={handleExport} disabled={members.length === 0} className="rounded-xl text-slate-400 hover:text-primary">
                    <FileDown className="h-5 w-5" />
                </Button>

                <input type="file" ref={fileInputRef} accept=".csv" className="hidden" onChange={handleFileChange} />
            </div>

            <Dialog open={!!inviteResult} onOpenChange={(open) => !open && setInviteResult(null)}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>登録完了 & 招待リンク</DialogTitle>
                        <DialogDescription>
                            一括登録が完了しました。以下の招待リンクをコピーして共有してください。
                        </DialogDescription>
                    </DialogHeader>
                    <div className="max-h-[60vh] overflow-y-auto space-y-2">
                        {inviteResult?.map((invite, i) => (
                            <div key={i} className="p-3 bg-slate-50 rounded-lg border text-sm">
                                <div className="font-bold mb-1">{invite.email} <span className="font-normal text-xs text-slate-500">({invite.names.join(", ")})</span></div>
                                <div className="flex gap-2">
                                    <Input value={invite.url} readOnly className="h-8 text-xs font-mono" />
                                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { navigator.clipboard.writeText(invite.url); toast.success("コピーしました"); }}><Copy className="h-4 w-4" /></Button>
                                </div>
                            </div>
                        ))}
                    </div>
                    <DialogFooter><Button onClick={() => setInviteResult(null)}>閉じる</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}