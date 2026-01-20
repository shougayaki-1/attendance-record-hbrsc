"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Download, Upload, Trash2, FolderPlus, UserPlus } from "lucide-react";
import { bulkAssignGroups, CsvGroupAssignmentData } from "@/actions/group-actions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";

type Props = {
    teamId: string;
};

type PreviewRow = {
    id: string;
    memberName: string;
    birthday: string;
    groupName: string;
    error?: string;
};

export function CsvGroupManager({ teamId }: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [step, setStep] = useState<"guide" | "preview">("guide");
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [previewData, setPreviewData] = useState<PreviewRow[]>([]);
    const [resultErrors, setResultErrors] = useState<string[]>([]);

    const handleDownloadTemplate = async () => {
        const Papa = (await import("papaparse")).default;

        const csv = Papa.unparse([
            { メンバー名: "佐藤 太郎", 生年月日: "2012/04/02", 追加先グループ名: "Aチーム" },
            { メンバー名: "佐藤 太郎", 生年月日: "2012/04/02", 追加先グループ名: "投手陣" },
            { メンバー名: "鈴木 花子", 生年月日: "2014/05/05", 追加先グループ名: "Bチーム" },
        ]);
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.setAttribute("download", "group_assign_template.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const processFile = async (file: File) => {
        const Papa = (await import("papaparse")).default;

        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const rows = results.data as any[];

                const mappedData: PreviewRow[] = rows.map((row, index) => {
                    const memberName = (row["メンバー名"] || row["member_name"] || row["name"] || "").trim();
                    const birthday = (row["生年月日"] || row["birthday"] || "").trim();
                    const groupName = (row["追加先グループ名"] || row["グループ名"] || row["group_name"] || row["group"] || "").trim();

                    let error = "";
                    if (!memberName) error = "メンバー名は必須です";
                    else if (!birthday) error = "生年月日は必須です";
                    else if (!groupName) error = "グループ名は必須です";

                    return {
                        id: `row-${index}`,
                        memberName,
                        birthday,
                        groupName,
                        error
                    };
                });

                if (mappedData.length === 0) {
                    toast.error("有効なデータが見つかりませんでした");
                    return;
                }

                setPreviewData(mappedData);
                setStep("preview");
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

    const handleSubmit = async () => {
        const validData = previewData.filter(d => !d.error);
        if (validData.length === 0) return;

        setIsProcessing(true);
        setResultErrors([]);

        try {
            const payload: CsvGroupAssignmentData[] = validData.map(d => ({
                memberName: d.memberName,
                birthday: d.birthday,
                groupName: d.groupName
            }));

            const res = await bulkAssignGroups(teamId, payload);
            if (res.success) {
                toast.success(`${res.count}件の所属を追加しました`);
                if (res.errors && res.errors.length > 0) {
                    setResultErrors(res.errors);
                } else {
                    setIsOpen(false);
                }
            } else {
                toast.error(res.error || "エラーが発生しました");
                if (res.errors) setResultErrors(res.errors);
            }
        } catch {
            toast.error("予期せぬエラーが発生しました");
        } finally {
            setIsProcessing(false);
        }
    };

    const reset = () => {
        setStep("guide");
        setPreviewData([]);
        setResultErrors([]);
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) setTimeout(reset, 300); }}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-primary" title="CSVでグループ所属追加">
                    <FolderPlus className="h-5 w-5" />
                </Button>
            </DialogTrigger>

            <DialogContent className="sm:max-w-[800px] max-h-[90vh] flex flex-col">
                {step === "guide" && (
                    <>
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <UserPlus className="h-5 w-5 text-primary" /> グループ所属の一括追加
                            </DialogTitle>
                            <DialogDescription>
                                既存のメンバーを既存のグループに追加します。<br />
                                <span className="text-red-500 font-bold">名前と生年月日</span>が一致するメンバーを対象とします。
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-6 py-4 flex-1 overflow-y-auto px-1">
                            <div className="space-y-4">
                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-sm space-y-2">
                                    <p className="font-bold text-slate-700">【CSVフォーマット】</p>
                                    <ul className="list-disc pl-5 text-slate-600 space-y-1">
                                        <li>1列目: <strong>メンバー名</strong> (必須)</li>
                                        <li>2列目: <strong>生年月日</strong> (必須: YYYY/MM/DD)</li>
                                        <li>3列目: <strong>追加先グループ名</strong> (必須)</li>
                                    </ul>
                                    <div className="pt-2">
                                        <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="h-8 text-xs gap-2">
                                            <Download className="h-3 w-3" /> テンプレートをダウンロード
                                        </Button>
                                    </div>
                                </div>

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
                                    <p className="text-sm font-bold text-slate-600">ファイルを選択 または ドラッグ＆ドロップ</p>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {step === "preview" && (
                    <>
                        <DialogHeader>
                            <DialogTitle>プレビュー</DialogTitle>
                        </DialogHeader>

                        {resultErrors.length > 0 && (
                            <Alert variant="destructive" className="mb-2 max-h-32 overflow-y-auto">
                                <AlertDescription>
                                    <p className="font-bold mb-1">以下のデータは処理されませんでした：</p>
                                    <ul className="list-disc pl-4 text-xs">
                                        {resultErrors.map((err, i) => <li key={i}>{err}</li>)}
                                    </ul>
                                </AlertDescription>
                            </Alert>
                        )}

                        {/* 修正: overflow-x-auto と min-width を設定 */}
                        <div className="flex-1 overflow-auto border rounded-lg bg-white my-2 relative">
                            <Table className="min-w-[600px]">
                                <TableHeader className="bg-slate-50 sticky top-0 z-10">
                                    <TableRow>
                                        <TableHead>メンバー名</TableHead>
                                        <TableHead>生年月日</TableHead>
                                        <TableHead>追加先グループ</TableHead>
                                        <TableHead className="w-[50px]"></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {previewData.map((row) => (
                                        <TableRow key={row.id} className={cn(row.error && "bg-red-50")}>
                                            <TableCell>
                                                <Input
                                                    value={row.memberName}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setPreviewData(prev => prev.map(p => p.id === row.id ? { ...p, memberName: val, error: !val ? "必須" : "" } : p));
                                                    }}
                                                    className={cn("h-8 text-sm", !row.memberName && "border-red-500")}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.birthday}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setPreviewData(prev => prev.map(p => p.id === row.id ? { ...p, birthday: val, error: !val ? "必須" : "" } : p));
                                                    }}
                                                    className={cn("h-8 text-sm", !row.birthday && "border-red-500")}
                                                    placeholder="YYYY/MM/DD"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    value={row.groupName}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setPreviewData(prev => prev.map(p => p.id === row.id ? { ...p, groupName: val, error: !val ? "必須" : "" } : p));
                                                    }}
                                                    className={cn("h-8 text-sm", !row.groupName && "border-red-500")}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500" onClick={() => setPreviewData(prev => prev.filter(p => p.id !== row.id))}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <DialogFooter>
                            <Button variant="ghost" onClick={reset} disabled={isProcessing}>戻る</Button>
                            <Button onClick={handleSubmit} disabled={isProcessing || previewData.length === 0} className="font-bold">
                                {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                所属を追加する
                            </Button>
                        </DialogFooter>
                    </>
                )}

                <input type="file" ref={fileInputRef} accept=".csv" className="hidden" onChange={handleFileChange} />
            </DialogContent>
        </Dialog>
    );
}