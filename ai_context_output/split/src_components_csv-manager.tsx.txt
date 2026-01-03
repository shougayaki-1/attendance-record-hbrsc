"use client";

import { useState, useRef } from "react";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileUp, Loader2, Download, Copy, Info, AlertTriangle, FileSpreadsheet, Check, Upload, Trash2, AlertCircle, Clock } from "lucide-react";
import { bulkManageMembers } from "@/actions/member-invite-actions";
import { toast } from "sonner";
import { Member } from "@/types/app";
import { cn } from "@/lib/utils";
import { calculateGraduationYearFromDob, getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

// UnifiedMember型を想定して email プロパティを使うため、Member型を拡張
// (実際には types/app.ts で UnifiedMember が email を持っていればそのままで良いが、念のため)
type ExportableMember = Member & {
    email?: string | null;
};

type Props = {
    teamId: string;
    members: ExportableMember[]; // 型を変更
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    teamCategory: string;
    baseGraduationAge: number;
};

type PreviewRow = {
    idx: string;
    command: 'add' | 'edit' | 'delete';
    id: string;
    name: string;
    birthday: string;
    parentEmail: string;
    role: string;
    error?: string;
    warning?: string;
};

export function CsvManager({ teamId, members, fMonth, fDay, gradeConfig, teamCategory, baseGraduationAge }: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [step, setStep] = useState<"guide" | "preview" | "result">("guide");
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isImporting, setIsImporting] = useState(false);

    const [previewData, setPreviewData] = useState<PreviewRow[]>([]);
    const [inviteResult, setInviteResult] = useState<{ email: string; url: string; names: string[] }[] | null>(null);
    const [expiresIn, setExpiresIn] = useState("30");

    // ★修正: エクスポート機能
    const handleExport = () => {
        const data = members.map(m => ({
            ID: m.id,
            名前: m.name,
            生年月日: m.birthday || "",
            保護者メール: m.email || "", // ★修正: 空文字ではなくメンバーのemailを出力
            権限: m.role || "general",
            操作: "",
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
            { ID: "", 名前: "佐藤 太郎", 生年月日: "2012/04/02", 保護者メール: "sato@example.com", 権限: "coach", 操作: "add" },
            { ID: "existing-uuid-...", 名前: "鈴木 花子", 生年月日: "2014/05/05", 保護者メール: "", 権限: "general", 操作: "edit" },
            { ID: "existing-uuid-...", 名前: "田中 削除", 生年月日: "", 保護者メール: "", 権限: "", 操作: "delete" },
        ]);
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.setAttribute("download", "template.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const processFile = (file: File) => {
        setIsImporting(true);
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                const rows = results.data as any[];

                const mappedData: PreviewRow[] = rows.map((row, index) => {
                    const id = (row["ID"] || row["id"] || "").trim();
                    const name = (row["名前"] || row["name"] || "").trim();
                    const birthday = (row["生年月日"] || row["birthday"] || "").trim().replace(/\//g, "-");
                    const email = (row["保護者メール"] || row["parentEmail"] || row["email"] || "").trim();

                    let role = (row["権限"] || row["role"] || "general").trim().toLowerCase();
                    const validRoles = ["admin", "manager", "coach", "general"];
                    if (!validRoles.includes(role)) role = "general";

                    let commandRaw = (row["操作"] || row["command"] || row["action"] || "add").trim().toLowerCase();
                    if (commandRaw === "追加") commandRaw = "add";
                    if (commandRaw === "編集" || commandRaw === "更新") commandRaw = "edit";
                    if (commandRaw === "削除") commandRaw = "delete";

                    if (!commandRaw) {
                        commandRaw = id ? "edit" : "add";
                    }

                    const command = commandRaw as 'add' | 'edit' | 'delete';

                    let error = "";
                    let warning = "";

                    if (command === 'add') {
                        if (!name) error = "名前は必須です";
                        if (!email) warning = "メールがないため招待状は送られません";

                        const existMember = members.find(m => m.name === name);
                        if (existMember) warning = `同名のメンバーが登録済みです (${existMember.name})`;
                    }
                    else if (command === 'edit') {
                        if (!id) error = "編集にはIDが必要です";
                        if (!name) error = "名前は必須です";
                        const target = members.find(m => m.id === id);
                        if (!target) error = "指定されたIDのメンバーが見つかりません";
                    }
                    else if (command === 'delete') {
                        if (!id) error = "削除にはIDが必要です";
                        const target = members.find(m => m.id === id);
                        if (!target) error = "指定されたIDのメンバーが見つかりません";
                    }

                    return {
                        idx: `row-${index}`,
                        command,
                        id,
                        name,
                        birthday,
                        parentEmail: email,
                        role,
                        error,
                        warning
                    };
                });

                if (mappedData.length === 0) {
                    toast.error("有効なデータが見つかりませんでした");
                    setIsImporting(false);
                    return;
                }

                setPreviewData(mappedData);
                setStep("preview");
                setIsImporting(false);
            }
        });
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) processFile(file);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && file.type === "text/csv") {
            processFile(file);
        } else {
            toast.error("CSVファイルのみアップロード可能です");
        }
    };

    const handleUpdateRow = (idx: string, field: keyof PreviewRow, value: string) => {
        setPreviewData(prev => prev.map(row => {
            if (row.idx !== idx) return row;
            return { ...row, [field]: value } as PreviewRow;
        }));
    };

    const handleDeleteRow = (idx: string) => {
        setPreviewData(prev => prev.filter(row => row.idx !== idx));
    };

    const handleSubmit = async () => {
        const validData = previewData.filter(d => !d.error);
        if (validData.length === 0) {
            toast.error("登録できるデータがありません");
            return;
        }

        const counts = {
            add: validData.filter(d => d.command === 'add').length,
            edit: validData.filter(d => d.command === 'edit').length,
            delete: validData.filter(d => d.command === 'delete').length,
        };

        if (!confirm(`以下の処理を実行します。よろしいですか？\n・追加: ${counts.add}件\n・更新: ${counts.edit}件\n・削除: ${counts.delete}件`)) return;

        setIsProcessing(true);
        try {
            const res = await bulkManageMembers(teamId, validData, window.location.origin, expiresIn);
            if (res.success) {
                const { added, updated, deleted, invites } = res.results;
                toast.success(`処理完了: 追加${added}, 更新${updated}, 削除${deleted}`);
                if (invites && invites.length > 0) {
                    setInviteResult(invites);
                    setStep("result");
                } else {
                    setIsOpen(false);
                }
            } else {
                toast.error(res.message);
            }
        } catch (e) {
            toast.error("エラーが発生しました");
        } finally {
            setIsProcessing(false);
        }
    };

    const reset = () => {
        setStep("guide");
        setPreviewData([]);
        setInviteResult(null);
        setExpiresIn("30");
    };

    const getCalculatedGrade = (dob: string) => {
        if (!dob) return "-";
        if (teamCategory !== TEAM_CATEGORY.SCHOOL) return "-";

        const gradYear = calculateGraduationYearFromDob(dob, baseGraduationAge, fMonth, fDay);
        if (!gradYear) return "不明";
        return getGradeLabel(gradYear, gradeConfig, fMonth, fDay);
    };

    const CommandBadge = ({ cmd }: { cmd: string }) => {
        switch (cmd) {
            case 'add': return <Badge className="bg-blue-500 hover:bg-blue-600">追加</Badge>;
            case 'edit': return <Badge className="bg-green-500 hover:bg-green-600">更新</Badge>;
            case 'delete': return <Badge variant="destructive">削除</Badge>;
            default: return <Badge variant="outline">不明</Badge>;
        }
    };

    return (
        <>
            <div className="flex gap-2">
                <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) setTimeout(reset, 300); }}>
                    <DialogTrigger asChild>
                        <Button variant="outline" disabled={isImporting} className="rounded-xl border-slate-200 text-slate-600 hover:text-primary font-bold gap-2">
                            {isImporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                            CSV一括管理
                        </Button>
                    </DialogTrigger>

                    <DialogContent className="sm:max-w-[900px] max-h-[90vh] flex flex-col">
                        {step === "guide" && (
                            <>
                                <DialogHeader>
                                    <DialogTitle className="flex items-center gap-2 text-xl">
                                        <FileSpreadsheet className="h-6 w-6 text-green-600" />
                                        CSV一括管理（追加・編集・削除）
                                    </DialogTitle>
                                    <DialogDescription>
                                        メンバーの追加だけでなく、エクスポートしたCSVを使って編集や削除も行えます。
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="space-y-6 py-4 flex-1 overflow-y-auto px-1">
                                    <div className="space-y-4">
                                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-sm space-y-3">
                                            <p className="font-bold text-slate-700">【使い方】</p>
                                            <ol className="list-decimal pl-5 text-slate-600 space-y-1">
                                                <li>現在のメンバーを<strong>エクスポート</strong>します（IDが含まれます）。</li>
                                                <li>CSVファイルを編集します。
                                                    <ul className="list-disc pl-5 mt-1 text-xs space-y-1">
                                                        <li><strong>編集する場合:</strong> 内容を書き換え、操作列を「edit」または空欄にします。IDは必須です。</li>
                                                        <li><strong>削除する場合:</strong> 操作列を「delete」にします。IDは必須です。</li>
                                                        <li><strong>追加する場合:</strong> 新しい行を追加し、IDは空欄、操作列を「add」または空欄にします。</li>
                                                    </ul>
                                                </li>
                                                <li>編集したファイルをアップロードします。</li>
                                            </ol>
                                            <div className="pt-2 flex gap-2">
                                                <Button variant="outline" size="sm" onClick={handleExport} disabled={members.length === 0} className="font-bold text-slate-600 border-slate-300">
                                                    <Download className="mr-2 h-4 w-4" /> 現在のメンバーをエクスポート
                                                </Button>
                                                <Button variant="ghost" size="sm" onClick={handleDownloadTemplate} className="text-slate-500 text-xs">
                                                    空のテンプレートをDL
                                                </Button>
                                            </div>
                                        </div>

                                        <div
                                            className={cn(
                                                "border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors",
                                                isDragging ? "border-primary bg-primary/5" : "border-slate-300 hover:border-primary hover:bg-slate-50"
                                            )}
                                            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                            onDragLeave={() => setIsDragging(false)}
                                            onDrop={handleDrop}
                                            onClick={() => fileInputRef.current?.click()}
                                        >
                                            <Upload className="h-10 w-10 text-slate-400 mx-auto mb-2" />
                                            <p className="text-sm font-bold text-slate-600">クリックしてファイルを選択</p>
                                            <p className="text-xs text-slate-400">または、ここにドラッグ＆ドロップ</p>
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}

                        {step === "preview" && (
                            <>
                                <DialogHeader>
                                    <DialogTitle>プレビュー・確認</DialogTitle>
                                    <DialogDescription>
                                        内容を確認してください。<br />
                                        <span className="text-red-500">赤色の行</span>はエラーのため処理されません。
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="flex-1 overflow-auto border rounded-lg bg-white my-2">
                                    <Table>
                                        <TableHeader className="bg-slate-50 sticky top-0 z-10">
                                            <TableRow>
                                                <TableHead className="w-[80px]">操作</TableHead>
                                                <TableHead className="min-w-[120px]">名前</TableHead>
                                                <TableHead className="min-w-[120px]">生年月日</TableHead>
                                                <TableHead className="min-w-[200px]">保護者メール(Addのみ)</TableHead>
                                                <TableHead className="min-w-[100px]">権限</TableHead>
                                                <TableHead className="w-[50px]"></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {previewData.map((row) => (
                                                <TableRow key={row.idx} className={cn(row.error ? "bg-red-50" : row.warning ? "bg-amber-50" : "")}>
                                                    <TableCell className="p-2">
                                                        <div className="flex flex-col items-center gap-1">
                                                            <CommandBadge cmd={row.command} />
                                                            {row.error && <span className="text-[10px] text-red-500 font-bold">{row.error}</span>}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Input
                                                            value={row.name}
                                                            onChange={(e) => handleUpdateRow(row.idx, "name", e.target.value)}
                                                            className={cn("h-8 text-sm", !row.name && row.command !== 'delete' && "border-red-500")}
                                                            disabled={row.command === 'delete'}
                                                        />
                                                        {row.warning && <div className="text-[10px] text-amber-600 mt-0.5">{row.warning}</div>}
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Input
                                                            value={row.birthday}
                                                            onChange={(e) => handleUpdateRow(row.idx, "birthday", e.target.value)}
                                                            className="h-8 text-sm"
                                                            placeholder="YYYY-MM-DD"
                                                            disabled={row.command === 'delete'}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Input
                                                            value={row.parentEmail}
                                                            onChange={(e) => handleUpdateRow(row.idx, "parentEmail", e.target.value)}
                                                            className="h-8 text-sm"
                                                            disabled={row.command !== 'add'}
                                                            placeholder={row.command !== 'add' ? "-" : ""}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Select value={row.role} onValueChange={(val) => handleUpdateRow(row.idx, "role", val)} disabled={row.command === 'delete'}>
                                                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="general">一般</SelectItem>
                                                                <SelectItem value="coach">Coach</SelectItem>
                                                                <SelectItem value="manager">Manager</SelectItem>
                                                                <SelectItem value="admin">Admin</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500" onClick={() => handleDeleteRow(row.idx)}>
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>

                                <div className="flex items-center justify-between gap-4 mt-2">
                                    <div className="flex items-center gap-2">
                                        <Label htmlFor="csv-expires" className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                            <Clock className="h-3 w-3" /> 招待リンク期限(Addのみ):
                                        </Label>
                                        <Select value={expiresIn} onValueChange={setExpiresIn}>
                                            <SelectTrigger id="csv-expires" className="h-8 w-[100px] text-xs">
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
                                    <div className="text-xs text-slate-500">
                                        実行対象: <span className="font-bold">{previewData.filter(d => !d.error).length}</span> 件
                                    </div>
                                </div>

                                <DialogFooter className="mt-4">
                                    <Button variant="ghost" onClick={reset}>戻る</Button>
                                    <Button onClick={handleSubmit} disabled={isProcessing || previewData.filter(d => !d.error).length === 0} className="font-bold">
                                        {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        処理を実行
                                    </Button>
                                </DialogFooter>
                            </>
                        )}

                        {step === "result" && (
                            <>
                                <DialogHeader>
                                    <DialogTitle className="flex items-center gap-2 text-green-600">
                                        <Check className="h-6 w-6" /> 完了
                                    </DialogTitle>
                                    <DialogDescription>
                                        処理が完了しました。追加されたメンバーの招待リンクは以下です。
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="max-h-[50vh] overflow-y-auto space-y-2 bg-slate-50 p-4 rounded-xl border flex-1">
                                    {inviteResult?.length === 0 ? (
                                        <p className="text-center text-sm text-slate-500">新規招待はありませんでした（更新・削除のみ実行）</p>
                                    ) : (
                                        inviteResult?.map((invite, i) => (
                                            <div key={i} className="p-3 bg-white rounded-lg border text-sm shadow-sm">
                                                <div className="font-bold mb-1.5 flex justify-between items-center">
                                                    <span>{invite.email}</span>
                                                    <span className="font-normal text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                                                        対象: {invite.names.join(", ")}
                                                    </span>
                                                </div>
                                                <div className="flex gap-2">
                                                    <Input value={invite.url} readOnly className="h-9 text-xs font-mono bg-slate-50" />
                                                    <Button size="icon" variant="secondary" className="h-9 w-9 border shadow-sm" onClick={() => { navigator.clipboard.writeText(invite.url); toast.success("コピーしました"); }}>
                                                        <Copy className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                                <DialogFooter>
                                    <Button onClick={() => setIsOpen(false)} className="w-full sm:w-auto font-bold">閉じる</Button>
                                </DialogFooter>
                            </>
                        )}
                    </DialogContent>
                </Dialog>

                {/* hidden input */}
                <input type="file" ref={fileInputRef} accept=".csv" className="hidden" onChange={handleFileChange} />
            </div>
        </>
    );
}