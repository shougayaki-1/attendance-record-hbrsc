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
import { bulkInsertMembers } from "@/actions/member-invite-actions";
import { toast } from "sonner";
import { Member } from "@/types/app";
import { cn } from "@/lib/utils";
import { calculateGraduationYearFromDob, getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";
import { Label } from "@/components/ui/label";

type Props = {
    teamId: string;
    members: Member[];
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    teamCategory: string;
    baseGraduationAge: number;
};

type PreviewRow = {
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

    const handleExport = () => {
        const data = members.map(m => ({
            名前: m.name,
            生年月日: m.birthday || "",
            保護者メール: "",
            権限: m.role || "general",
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
            { 名前: "佐藤 太郎", 生年月日: "2012/04/02", 保護者メール: "sato@example.com", 権限: "coach" },
            { 名前: "鈴木 花子", 生年月日: "2014/05/05", 保護者メール: "suzuki@example.com", 権限: "" },
            { 名前: "田中 監督", 生年月日: "", 保護者メール: "tanaka@example.com", 権限: "admin" },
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
                    const name = (row["名前"] || row["name"] || "").trim();
                    const birthday = (row["生年月日"] || row["birthday"] || "").trim().replace(/\//g, "-");
                    const email = (row["保護者メール"] || row["parentEmail"] || row["email"] || "").trim();

                    // ★修正: 権限を小文字化し、有効な値のみ採用（それ以外はgeneral）
                    let role = (row["権限"] || row["role"] || "general").trim().toLowerCase();
                    const validRoles = ["admin", "manager", "coach", "general"];
                    if (!validRoles.includes(role)) {
                        role = "general";
                    }

                    let error = "";
                    let warning = "";

                    if (!name) error = "名前は必須です";
                    else if (!email) error = "メールは必須です";

                    const existMember = members.find(m => m.name === name);
                    if (existMember) {
                        warning = `同名のメンバーが登録済みです (${existMember.name})`;
                    }

                    return {
                        id: `row-${index}`,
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

    const handleUpdateRow = (id: string, field: keyof PreviewRow, value: string) => {
        setPreviewData(prev => prev.map(row => {
            if (row.id !== id) return row;
            const updated = { ...row, [field]: value };

            let error = "";
            if (!updated.name) error = "名前は必須です";
            else if (!updated.parentEmail) error = "メールは必須です";

            return { ...updated, error };
        }));
    };

    const handleDeleteRow = (id: string) => {
        setPreviewData(prev => prev.filter(row => row.id !== id));
    };

    const handleSubmit = async () => {
        const validData = previewData.filter(d => !d.error);
        if (validData.length === 0) {
            toast.error("登録できるデータがありません");
            return;
        }

        if (!confirm(`${validData.length}件のデータを登録しますか？`)) return;

        setIsProcessing(true);
        try {
            const res = await bulkInsertMembers(teamId, validData, window.location.origin, expiresIn);
            if (res.success) {
                toast.success("登録が完了しました");
                if (res.invites && res.invites.length > 0) {
                    setInviteResult(res.invites);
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

    return (
        <>
            <div className="flex gap-2">
                <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) setTimeout(reset, 300); }}>
                    <DialogTrigger asChild>
                        <Button variant="outline" disabled={isImporting} className="rounded-xl border-slate-200 text-slate-600 hover:text-primary font-bold gap-2">
                            {isImporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                            CSV一括登録
                        </Button>
                    </DialogTrigger>

                    <DialogContent className="sm:max-w-[800px] max-h-[90vh] flex flex-col">
                        {step === "guide" && (
                            <>
                                <DialogHeader>
                                    <DialogTitle className="flex items-center gap-2 text-xl">
                                        <FileSpreadsheet className="h-6 w-6 text-green-600" />
                                        CSV一括登録の手順
                                    </DialogTitle>
                                    <DialogDescription>
                                        以下の手順に従って、メンバーデータを一括で登録してください。
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="space-y-6 py-4 flex-1 overflow-y-auto px-1">
                                    <div className="space-y-4">
                                        <div className="flex gap-4 items-start">
                                            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold shrink-0">1</div>
                                            <div>
                                                <h4 className="font-bold text-slate-800">テンプレートをダウンロード</h4>
                                                <p className="text-sm text-slate-500 mb-2">下のボタンから専用のCSVテンプレートをダウンロードしてください。</p>
                                                <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="font-bold text-slate-600 border-slate-300">
                                                    <Download className="mr-2 h-4 w-4" /> テンプレートDL
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="flex gap-4 items-start">
                                            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold shrink-0">2</div>
                                            <div>
                                                <h4 className="font-bold text-slate-800">データを入力</h4>
                                                <p className="text-sm text-slate-500 mb-2">Excelやスプレッドシート等で開いて入力し、CSV形式で保存してください。</p>
                                                <Alert className="bg-slate-50 border-slate-200">
                                                    <Info className="h-4 w-4 text-blue-500" />
                                                    <AlertTitle className="text-xs font-bold text-slate-700">入力ルール</AlertTitle>
                                                    <AlertDescription className="text-xs text-slate-500 space-y-1 mt-1">
                                                        <p>● <span className="font-bold">名前・保護者メール</span>は必須です。</p>
                                                        <p>● 学校チームの選手の場合、生年月日は <span className="font-mono bg-white px-1 border rounded">YYYY-MM-DD</span> 形式で入力。</p>
                                                        <p>● 権限は空欄（一般）か、admin / manager / coach のいずれか。</p>
                                                        <p>● <span className="font-bold">同一の保護者メール</span>で複数行（兄弟）登録可能です。</p>
                                                    </AlertDescription>
                                                </Alert>
                                            </div>
                                        </div>
                                        <div className="flex gap-4 items-start">
                                            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold shrink-0">3</div>
                                            <div className="w-full">
                                                <h4 className="font-bold text-slate-800 mb-2">ファイルをアップロード</h4>
                                                <div
                                                    className={cn(
                                                        "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors",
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
                                    </div>
                                </div>
                            </>
                        )}

                        {step === "preview" && (
                            <>
                                <DialogHeader>
                                    <DialogTitle>プレビュー・編集</DialogTitle>
                                    <DialogDescription>
                                        登録内容を確認してください。<br />
                                        <span className="text-amber-600 flex items-center gap-1 text-xs"><AlertTriangle className="h-3 w-3" /> は重複警告、<span className="text-red-500">赤色</span> はエラーです。</span>
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="flex-1 overflow-auto border rounded-lg bg-white my-2">
                                    <Table>
                                        <TableHeader className="bg-slate-50 sticky top-0 z-10">
                                            <TableRow>
                                                <TableHead className="w-[30px]"></TableHead>
                                                <TableHead className="min-w-[120px]">名前</TableHead>
                                                <TableHead className="min-w-[120px]">生年月日</TableHead>
                                                <TableHead className="min-w-[80px]">学年(自動)</TableHead>
                                                <TableHead className="min-w-[200px]">保護者メール</TableHead>
                                                <TableHead className="min-w-[100px]">権限</TableHead>
                                                <TableHead className="w-[50px]"></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {previewData.map((row) => (
                                                <TableRow key={row.id} className={cn(row.error ? "bg-red-50" : row.warning ? "bg-amber-50" : "")}>
                                                    <TableCell className="p-2 text-center">
                                                        {row.error ? <AlertCircle className="h-4 w-4 text-red-500" /> :
                                                            row.warning ?
                                                                <span title={row.warning} className="inline-flex items-center justify-center">
                                                                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                                                                </span> : null}
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Input
                                                            value={row.name}
                                                            onChange={(e) => handleUpdateRow(row.id, "name", e.target.value)}
                                                            className={cn("h-8 text-sm", !row.name && "border-red-500")}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Input
                                                            value={row.birthday}
                                                            onChange={(e) => handleUpdateRow(row.id, "birthday", e.target.value)}
                                                            className="h-8 text-sm"
                                                            placeholder="YYYY-MM-DD"
                                                        />
                                                    </TableCell>
                                                    <TableCell className="p-2 text-center font-bold text-slate-600 text-xs">
                                                        {getCalculatedGrade(row.birthday)}
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Input
                                                            value={row.parentEmail}
                                                            onChange={(e) => handleUpdateRow(row.id, "parentEmail", e.target.value)}
                                                            className={cn("h-8 text-sm", !row.parentEmail && "border-red-500")}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="p-2">
                                                        <Select value={row.role} onValueChange={(val) => handleUpdateRow(row.id, "role", val)}>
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
                                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500" onClick={() => handleDeleteRow(row.id)}>
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                                <div className="text-right text-xs text-slate-500 flex justify-between items-center">
                                    <div className="flex items-center gap-2">
                                        <Label htmlFor="csv-expires" className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                            <Clock className="h-3 w-3" /> 招待リンク期限:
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
                                    <span>登録予定: {previewData.filter(d => !d.error).length}件 / エラー: {previewData.filter(d => d.error).length}件</span>
                                </div>

                                <DialogFooter>
                                    <Button variant="ghost" onClick={reset}>戻る</Button>
                                    <Button onClick={handleSubmit} disabled={isProcessing || previewData.filter(d => !d.error).length === 0} className="font-bold">
                                        {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        一括登録を実行
                                    </Button>
                                </DialogFooter>
                            </>
                        )}

                        {step === "result" && (
                            <>
                                <DialogHeader>
                                    <DialogTitle className="flex items-center gap-2 text-green-600">
                                        <Check className="h-6 w-6" /> 登録完了
                                    </DialogTitle>
                                    <DialogDescription>
                                        以下の招待リンクをコピーして、各保護者に共有してください。
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="max-h-[50vh] overflow-y-auto space-y-2 bg-slate-50 p-4 rounded-xl border flex-1">
                                    {inviteResult?.map((invite, i) => (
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
                                    ))}
                                </div>
                                <DialogFooter>
                                    <Button onClick={() => setIsOpen(false)} className="w-full sm:w-auto font-bold">閉じる</Button>
                                </DialogFooter>
                            </>
                        )}
                    </DialogContent>
                </Dialog>

                <Button variant="ghost" onClick={handleExport} disabled={members.length === 0} className="rounded-xl text-slate-400 hover:text-primary" title="メンバー一覧をエクスポート">
                    <Download className="h-5 w-5" />
                </Button>

                <input type="file" ref={fileInputRef} accept=".csv" className="hidden" onChange={handleFileChange} />
            </div>
        </>
    );
}