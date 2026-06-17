"use client";

import { useState, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    FileSpreadsheet, Loader2, Download, Upload, Trash2, Filter, ChevronsUpDown,
    AlertTriangle, Info, UserPlus, UserMinus, UserRoundPen, Check, ArrowRight, TableProperties,
    Clock, Copy
} from "lucide-react";
import { bulkManageMembers } from "@/actions/member-invite-actions";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";
import { Member, Group } from "@/types/app";
import { cn } from "@/lib/utils";
import { GradeConfig, getGradeLabel } from "@/lib/grade-logic";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { TEAM_CATEGORY, MEMBER_STATUS } from "@/lib/constants";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, isValid } from "date-fns";

type ExportableMember = Member & {
    email?: string | null;
    group_ids?: string[];
};

type Props = {
    teamId: string;
    members: ExportableMember[];
    groups: Group[];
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
    groupNames: string;
    error?: string;
    warning?: string;
    isNew?: boolean;
};

// --- MultiSelect Component (変更なし) ---
type Option = { label: string; value: string };

function MultiSelect({
    title,
    options,
    selected,
    onChange
}: {
    title: string;
    options: Option[];
    selected: string[];
    onChange: (values: string[]) => void;
}) {
    const [open, setOpen] = useState(false);

    const handleSelect = (value: string) => {
        if (selected.includes(value)) {
            onChange(selected.filter((item) => item !== value));
        } else {
            onChange([...selected, value]);
        }
    };

    const handleSelectAll = () => {
        if (selected.length === options.length) {
            onChange([]);
        } else {
            onChange(options.map(o => o.value));
        }
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between h-10 px-3 bg-white border-slate-200">
                    <div className="flex gap-1 overflow-hidden">
                        {selected.length === 0 && <span className="text-slate-500 font-normal">未選択 (全員)</span>}
                        {selected.length > 0 && selected.length <= 2 && (
                            options.filter(o => selected.includes(o.value)).map(o => (
                                <Badge key={o.value} variant="secondary" className="mr-1 text-[10px] px-1 h-5">{o.label}</Badge>
                            ))
                        )}
                        {selected.length > 2 && (
                            <Badge variant="secondary" className="text-[10px] px-2 h-5">
                                {selected.length}件選択中
                            </Badge>
                        )}
                    </div>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[200px] p-0" align="start">
                <div className="p-2 border-b">
                    <div className="flex items-center space-x-2 cursor-pointer hover:bg-slate-100 p-2 rounded-md" onClick={handleSelectAll}>
                        <Checkbox checked={selected.length === options.length && options.length > 0} id={`select-all-${title}`} />
                        <label htmlFor={`select-all-${title}`} className="text-sm font-bold cursor-pointer flex-1">
                            {selected.length === options.length ? "選択解除" : "すべて選択"}
                        </label>
                    </div>
                </div>
                <ScrollArea className="h-[200px]">
                    <div className="p-2 space-y-1">
                        {options.map((option) => (
                            <div
                                key={option.value}
                                className="flex items-center space-x-2 cursor-pointer hover:bg-slate-100 p-2 rounded-md transition-colors"
                                onClick={() => handleSelect(option.value)}
                            >
                                <Checkbox
                                    id={`${title}-${option.value}`}
                                    checked={selected.includes(option.value)}
                                    className="border-slate-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                />
                                <label
                                    htmlFor={`${title}-${option.value}`}
                                    className="text-sm cursor-pointer flex-1 leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                >
                                    {option.label}
                                </label>
                            </div>
                        ))}
                        {options.length === 0 && <p className="text-xs text-slate-400 text-center py-4">選択肢がありません</p>}
                    </div>
                </ScrollArea>
            </PopoverContent>
        </Popover>
    );
}

// 日付正規化ヘルパー
const normalizeDate = (dateStr: string): string => {
    if (!dateStr) return "";
    const cleanStr = dateStr.trim().replace(/\//g, "-");
    const parsed = new Date(cleanStr);
    if (!isValid(parsed)) return dateStr;
    return format(parsed, "yyyy-MM-dd");
};

export function CsvManager({ teamId, members, groups, fMonth, fDay, gradeConfig, teamCategory, baseGraduationAge: _baseGraduationAge }: Props) {
    const confirm = useConfirm();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<"export" | "import">("export");

    // Import States
    const [step, setStep] = useState<"guide" | "preview" | "result">("guide");
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [processingProgress, setProcessingProgress] = useState(0); // ★追加: 進捗率
    const [isImporting, setIsImporting] = useState(false);
    const [previewData, setPreviewData] = useState<PreviewRow[]>([]);
    const [inviteResult, setInviteResult] = useState<{ email: string; url: string; names: string[] }[] | null>(null);
    const [expiresIn, setExpiresIn] = useState("30");

    // Export Filter States
    const [filterStatus, setFilterStatus] = useState<string>("active");
    const [filterRoles, setFilterRoles] = useState<string[]>([]);
    const [filterGrades, setFilterGrades] = useState<string[]>([]);
    const [filterGroupIds, setFilterGroupIds] = useState<string[]>([]);

    const groupMap = useMemo(() => {
        return new Map(groups.map(g => [g.id, g.name]));
    }, [groups]);

    const gradeOptions = useMemo(() => {
        if (teamCategory !== TEAM_CATEGORY.SCHOOL) return [];
        const grades = new Set(members.map(m =>
            getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay)
        ));
        return Array.from(grades).filter(Boolean).sort().map(g => ({ label: g, value: g }));
    }, [members, gradeConfig, fMonth, fDay, teamCategory]);

    const groupOptions = useMemo(() => {
        return groups.map(g => ({ label: g.name, value: g.id }));
    }, [groups]);

    const roleOptions = [
        { label: "選手 (General)", value: "player" },
        { label: "スタッフ (Admin/Coach...)", value: "staff" },
    ];

    const generateCsvData = (targetMembers: ExportableMember[]) => {
        return targetMembers.map(m => {
            const groupNames = m.group_ids?.map(gid => groupMap.get(gid)).filter(Boolean).join(",") || "";
            const gradeLabel = teamCategory === TEAM_CATEGORY.SCHOOL
                ? getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay)
                : "-";

            return {
                名前: m.name,
                生年月日: m.birthday || "",
                保護者メール: m.email || "",
                属性: m.role || "general",
                グループ: groupNames,
                学年: gradeLabel,
                操作: "",
            };
        });
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const executeDownload = async (data: any[], filename: string) => {
        const Papa = (await import("papaparse")).default;
        const csv = Papa.unparse(data);
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.setAttribute("download", filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleExport = async () => {
        const filteredMembers = members.filter(m => {
            if (filterStatus !== "all") {
                if (filterStatus === "active" && m.status !== MEMBER_STATUS.ACTIVE) return false;
                if (filterStatus === "archived" && m.status !== MEMBER_STATUS.ARCHIVED) return false;
            }
            if (filterRoles.length > 0) {
                const isStaff = m.role && m.role !== 'general';
                const isPlayer = !m.role || m.role === 'general';
                let roleMatch = false;
                if (filterRoles.includes("staff") && isStaff) roleMatch = true;
                if (filterRoles.includes("player") && isPlayer) roleMatch = true;
                if (!roleMatch) return false;
            }
            if (filterGrades.length > 0 && teamCategory === TEAM_CATEGORY.SCHOOL) {
                const label = getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay);
                if (!filterGrades.includes(label)) return false;
            }
            if (filterGroupIds.length > 0) {
                const memberGroupIds = m.group_ids || [];
                const hasCommon = memberGroupIds.some(id => filterGroupIds.includes(id));
                if (!hasCommon) return false;
            }
            return true;
        });

        if (filteredMembers.length === 0) {
            toast.error("条件に一致するメンバーがいません");
            return;
        }

        const data = generateCsvData(filteredMembers);
        const dateStr = new Date().toISOString().split('T')[0];
        await executeDownload(data, `members_export_${dateStr}.csv`);
        toast.success(`${filteredMembers.length}件を出力しました`);
    };

    const handleQuickExport = async () => {
        const activeMembers = members.filter(m => m.status === MEMBER_STATUS.ACTIVE);
        if (activeMembers.length === 0) {
            toast.error("現役メンバーがいません");
            return;
        }
        const data = generateCsvData(activeMembers);
        const dateStr = new Date().toISOString().split('T')[0];
        await executeDownload(data, `member_list_edit_${dateStr}.csv`);
        toast.success("編集用リストをダウンロードしました");
    };

    const handleDownloadTemplate = async () => {
        const Papa = (await import("papaparse")).default;
        const csv = Papa.unparse([
            { 名前: "佐藤 太郎", 生年月日: "2012-04-02", 保護者メール: "sato@example.com", 属性: "coach", グループ: "Aチーム,投手", 操作: "ADD" },
            { 名前: "鈴木 花子", 生年月日: "2014-05-05", 保護者メール: "", 属性: "general", グループ: "Bチーム", 操作: "EDIT" },
            { 名前: "田中 削除", 生年月日: "2013-01-01", 保護者メール: "", 属性: "", グループ: "", 操作: "DELETE" },
        ]);
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.setAttribute("download", "template.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const processFile = async (file: File) => {
        setIsImporting(true);
        const Papa = (await import("papaparse")).default;

        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const rows = results.data as any[];

                const mappedData: PreviewRow[] = rows.map((row, index) => {
                    const name = (row["名前"] || row["name"] || "").trim();
                    const birthdayRaw = (row["生年月日"] || row["birthday"] || "").trim();
                    const birthday = normalizeDate(birthdayRaw);
                    const email = (row["保護者メール"] || row["parentEmail"] || row["email"] || "").trim();
                    const groupNames = (row["グループ"] || row["groups"] || "").trim();

                    let role = (row["属性"] || row["権限"] || row["role"] || "general").trim().toLowerCase();
                    const validRoles = ["admin", "manager", "coach", "general"];
                    if (!validRoles.includes(role)) role = "general";

                    let commandRaw = (row["操作"] || row["command"] || row["action"] || "").trim().toUpperCase();
                    if (commandRaw === "追加" || commandRaw === "ADD") commandRaw = "add";
                    if (commandRaw === "編集" || commandRaw === "更新" || commandRaw === "EDIT") commandRaw = "edit";
                    if (commandRaw === "削除" || commandRaw === "DELETE") commandRaw = "delete";

                    let id = "";
                    let isNew = false;

                    const match = members.find(m =>
                        m.name === name &&
                        (m.birthday === birthday || normalizeDate(m.birthday || "") === birthday)
                    );

                    if (match) {
                        id = match.id;
                        isNew = false;
                        if (!commandRaw) commandRaw = "edit";
                    } else {
                        isNew = true;
                        if (!commandRaw && commandRaw !== "delete") {
                            commandRaw = "add";
                        }
                    }

                    const command = commandRaw as 'add' | 'edit' | 'delete';
                    let error = "";
                    let warning = "";

                    if (!name) error = "名前は必須です";
                    else if (!birthday) error = "生年月日は必須です";

                    if (command === 'add') {
                        if (!isNew) warning = "同姓同名・同誕生日のメンバーが既にいます(重複登録されます)";
                        if (!email) warning = (warning ? warning + "\n" : "") + "メール未入力のため招待状は送信されません";
                    } else if (command === 'edit') {
                        if (isNew) error = "一致するメンバーが見つかりません";
                    } else if (command === 'delete') {
                        if (isNew) error = "削除対象が見つかりません";
                    }

                    return {
                        idx: `row-${index}`,
                        command,
                        id,
                        name,
                        birthday,
                        parentEmail: email,
                        role,
                        groupNames,
                        error,
                        warning,
                        isNew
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

        if (!(await confirm({
            title: "CSV取り込みの実行",
            description: `以下の処理を実行します。よろしいですか？\n・追加: ${counts.add}件\n・更新: ${counts.edit}件\n・削除: ${counts.delete}件`,
            confirmText: "実行する",
        }))) return;

        setIsProcessing(true);
        setProcessingProgress(0);

        try {
            // ★修正: チャンク分割して送信 (50件ずつ)
            const CHUNK_SIZE = 50;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const chunks: any[] = [];
            for (let i = 0; i < validData.length; i += CHUNK_SIZE) {
                // 修正: 安全なスライス
                chunks.push(validData.slice(i, i + CHUNK_SIZE));
            }

            let totalAdded = 0;
            let totalUpdated = 0;
            let totalDeleted = 0;
            let allInvites: { email: string; url: string; names: string[] }[] = [];

            for (let i = 0; i < chunks.length; i++) {
                // 修正: 安全なアクセス
                const chunk = chunks[i];
                if (!chunk) continue;

                const res = await bulkManageMembers(teamId, chunk, window.location.origin, expiresIn);

                if (res.success) {
                    totalAdded += res.results.added;
                    totalUpdated += res.results.updated;
                    totalDeleted += res.results.deleted;
                    if (res.results.invites) {
                        allInvites = [...allInvites, ...res.results.invites];
                    }
                } else {
                    console.error("Chunk processing failed:", res.message);
                    toast.error(`一部のデータ処理中にエラーが発生しました: ${res.message}`);
                }

                // 進捗更新
                setProcessingProgress(Math.round(((i + 1) / chunks.length) * 100));
            }

            toast.success(`処理完了: 追加${totalAdded}, 更新${totalUpdated}, 削除${totalDeleted}`);
            if (allInvites.length > 0) {
                setInviteResult(allInvites);
                setStep("result");
            } else {
                setIsOpen(false);
            }

        } catch (e) {
            console.error(e);
            toast.error("エラーが発生しました");
        } finally {
            setIsProcessing(false);
            setProcessingProgress(0);
        }
    };

    const reset = () => {
        setStep("guide");
        setPreviewData([]);
        setInviteResult(null);
        setExpiresIn("30");
    };

    const CommandBadge = ({ cmd }: { cmd: string }) => {
        switch (cmd) {
            case 'add':
                return (
                    <Badge className="bg-blue-600 hover:bg-blue-700 flex items-center gap-1 pl-1 pr-2">
                        <UserPlus className="h-3 w-3" /> 追加
                    </Badge>
                );
            case 'edit':
                return (
                    <Badge className="bg-emerald-600 hover:bg-emerald-700 flex items-center gap-1 pl-1 pr-2">
                        <UserRoundPen className="h-3 w-3" /> 更新
                    </Badge>
                );
            case 'delete':
                return (
                    <Badge variant="destructive" className="flex items-center gap-1 pl-1 pr-2">
                        <UserMinus className="h-3 w-3" /> 削除
                    </Badge>
                );
            default:
                return <Badge variant="outline">不明</Badge>;
        }
    };

    return (
        <>
            <div className="flex gap-2">
                <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) setTimeout(reset, 300); }}>
                    <DialogTrigger asChild>
                        <Button variant="outline" disabled={isImporting} className="rounded-xl border-slate-200 text-slate-600 hover:text-primary font-bold gap-2">
                            {isImporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
                            CSV管理
                        </Button>
                    </DialogTrigger>

                    <DialogContent className="w-full max-w-[95vw] sm:max-w-[900px] max-h-[90vh] flex flex-col p-6 rounded-2xl">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-xl">
                                <FileSpreadsheet className="h-6 w-6 text-green-600" />
                                メンバーCSV管理
                            </DialogTitle>
                            <DialogDescription>
                                CSVファイルを使ってメンバーを一括管理します。
                            </DialogDescription>
                        </DialogHeader>

                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as any)} className="flex-1 flex flex-col overflow-hidden mt-2">
                            <TabsList className="grid w-full grid-cols-2 mb-4 bg-slate-100 p-1">
                                <TabsTrigger value="export" className="rounded-lg font-bold">エクスポート (詳細)</TabsTrigger>
                                <TabsTrigger value="import" className="rounded-lg font-bold">インポート (追加・編集・削除)</TabsTrigger>
                            </TabsList>

                            {/* Export Tab */}
                            <TabsContent value="export" className="flex-1 overflow-y-auto space-y-4 px-1 mt-0">
                                <div className="space-y-4 p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                    <h3 className="font-bold text-slate-700 flex items-center gap-2 text-sm">
                                        <Filter className="h-4 w-4 text-primary" /> フィルター設定
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold text-slate-500">ステータス</Label>
                                            <Select value={filterStatus} onValueChange={setFilterStatus}>
                                                <SelectTrigger className="bg-white border-slate-200 h-10 rounded-lg"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="active">現役のみ</SelectItem>
                                                    <SelectItem value="archived">アーカイブ (OB/OG) のみ</SelectItem>
                                                    <SelectItem value="all">すべて</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold text-slate-500">属性 (複数選択可)</Label>
                                            <MultiSelect title="属性" options={roleOptions} selected={filterRoles} onChange={setFilterRoles} />
                                        </div>
                                        {teamCategory === TEAM_CATEGORY.SCHOOL && (
                                            <div className="space-y-2">
                                                <Label className="text-xs font-bold text-slate-500">学年 (複数選択可)</Label>
                                                <MultiSelect title="学年" options={gradeOptions} selected={filterGrades} onChange={setFilterGrades} />
                                            </div>
                                        )}
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold text-slate-500">グループ (複数選択可)</Label>
                                            <MultiSelect title="グループ" options={groupOptions} selected={filterGroupIds} onChange={setFilterGroupIds} />
                                        </div>
                                    </div>
                                </div>
                                <div className="flex justify-end pt-4">
                                    <Button onClick={handleExport} className="w-full sm:w-auto font-bold gap-2 h-12 rounded-xl bg-primary hover:bg-primary/90 shadow-md">
                                        <Download className="h-5 w-5" /> CSVをダウンロード
                                    </Button>
                                </div>
                            </TabsContent>

                            {/* Import Tab */}
                            <TabsContent value="import" className="flex-1 flex flex-col overflow-hidden mt-0">
                                {step === "guide" && (
                                    <div className="space-y-6 flex-1 overflow-y-auto px-1 py-2">
                                        {/* 全体の流れ説明 */}
                                        <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch">
                                            <div className="flex-1 bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col items-center text-center">
                                                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold mb-2">1</div>
                                                <div className="font-bold text-slate-700 text-sm">ダウンロード</div>
                                                <div className="text-xs text-slate-500 mt-1">現在のリストか<br />テンプレートをDL</div>
                                            </div>
                                            <div className="hidden md:flex items-center text-slate-300"><ArrowRight /></div>
                                            <div className="flex-1 bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col items-center text-center">
                                                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold mb-2">2</div>
                                                <div className="font-bold text-slate-700 text-sm">編集・保存</div>
                                                <div className="text-xs text-slate-500 mt-1">Excel等で編集<br />(UTF-8で保存)</div>
                                            </div>
                                            <div className="hidden md:flex items-center text-slate-300"><ArrowRight /></div>
                                            <div className="flex-1 bg-slate-50 rounded-xl p-4 border border-slate-100 flex flex-col items-center text-center">
                                                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold mb-2">3</div>
                                                <div className="font-bold text-slate-700 text-sm">アップロード</div>
                                                <div className="text-xs text-slate-500 mt-1">この画面に<br />ファイルをドロップ</div>
                                            </div>
                                        </div>

                                        {/* 各列の説明テーブル */}
                                        <div className="border rounded-xl overflow-hidden bg-white shadow-sm mb-6">
                                            <div className="bg-slate-100 text-slate-600 text-xs font-bold p-2 border-b flex items-center gap-2">
                                                <TableProperties className="h-4 w-4" /> CSVファイルの入力イメージ (1行目はヘッダー)
                                            </div>
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-sm min-w-[600px]">
                                                    <thead>
                                                        <tr className="bg-slate-50 border-b">
                                                            <th className="p-3 text-slate-700 font-bold min-w-[120px]">名前 <span className="text-red-500">*</span></th>
                                                            <th className="p-3 text-slate-700 font-bold min-w-[120px]">生年月日 <span className="text-red-500">*</span></th>
                                                            <th className="p-3 text-slate-700 font-bold min-w-[180px]">保護者メール</th>
                                                            <th className="p-3 text-slate-700 font-bold min-w-[150px]">グループ</th>
                                                            <th className="p-3 text-slate-700 font-bold min-w-[100px]">操作</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        <tr className="border-b bg-white">
                                                            <td className="p-3 text-slate-500 text-xs">本人確認に使用<br/>(同姓同名対策)</td>
                                                            <td className="p-3 text-slate-500 text-xs">本人確認に使用<br/>(YYYY/MM/DD)</td>
                                                            <td className="p-3 text-slate-500 text-xs">招待状の送付先<br/>(未入力可)</td>
                                                            <td className="p-3 text-slate-500 text-xs">カンマ区切りで<br/>複数指定可</td>
                                                            <td className="p-3 text-slate-500 text-xs">
                                                                <span className="font-bold">ADD</span> / <span className="font-bold">EDIT</span><br/><span className="font-bold">DELETE</span>
                                                            </td>
                                                        </tr>
                                                        <tr className="bg-blue-50/20">
                                                            <td className="p-3 font-mono text-xs">山田 太郎</td>
                                                            <td className="p-3 font-mono text-xs">2012/04/01</td>
                                                            <td className="p-3 font-mono text-xs">parent@ex.com</td>
                                                            <td className="p-3 font-mono text-xs">Aチーム, 投手</td>
                                                            <td className="p-3"><Badge className="bg-blue-600 text-[10px]">ADD</Badge></td>
                                                        </tr>
                                                        <tr className="bg-white">
                                                            <td className="p-3 font-mono text-xs">佐藤 花子</td>
                                                            <td className="p-3 font-mono text-xs">2013/05/05</td>
                                                            <td className="p-3 font-mono text-xs"></td>
                                                            <td className="p-3 font-mono text-xs">Bチーム</td>
                                                            <td className="p-3"><Badge variant="destructive" className="text-[10px]">DELETE</Badge></td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* 操作コマンドの説明 */}
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex items-start gap-3">
                                                <div className="p-2 bg-white rounded-lg text-blue-600 shadow-sm mt-1"><UserPlus className="h-5 w-5" /></div>
                                                <div>
                                                    <div className="font-bold text-blue-800 text-sm mb-1">追加 (ADD)</div>
                                                    <div className="text-[10px] text-blue-600 leading-tight">
                                                        リストにない名前と生年月日を入力すると新規登録されます。<br/>(空欄でもOK)
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 flex items-start gap-3">
                                                <div className="p-2 bg-white rounded-lg text-emerald-600 shadow-sm mt-1"><UserRoundPen className="h-5 w-5" /></div>
                                                <div>
                                                    <div className="font-bold text-emerald-800 text-sm mb-1">更新 (EDIT)</div>
                                                    <div className="text-[10px] text-emerald-600 leading-tight">
                                                        既存の名前と生年月日を入力し、他の項目を変更すると更新されます。<br/>(空欄でもOK)
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="bg-red-50 border border-red-100 rounded-xl p-3 flex items-start gap-3">
                                                <div className="p-2 bg-white rounded-lg text-red-600 shadow-sm mt-1"><UserMinus className="h-5 w-5" /></div>
                                                <div>
                                                    <div className="font-bold text-red-800 text-sm mb-1">削除 (DELETE)</div>
                                                    <div className="text-[10px] text-red-600 leading-tight">
                                                        操作列に「<span className="font-bold">DELETE</span>」と入力すると、そのメンバーを削除します。
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-col sm:flex-row gap-3">
                                            <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="h-10 text-xs gap-2 border-slate-300 font-bold text-slate-600 flex-1">
                                                <FileSpreadsheet className="h-4 w-4" /> 空のテンプレートをDL
                                            </Button>
                                            <Button variant="outline" size="sm" onClick={handleQuickExport} className="h-10 text-xs gap-2 border-blue-300 bg-blue-50 text-blue-700 font-bold flex-1 hover:bg-blue-100">
                                                <Download className="h-4 w-4" /> 現在のリストをDL (編集用)
                                            </Button>
                                        </div>

                                        <Alert className="bg-amber-50 border-amber-200 text-amber-800">
                                            <Info className="h-4 w-4" />
                                            <AlertDescription className="text-xs leading-relaxed font-bold">
                                                【重要】Excelをお使いの方へ<br/>
                                                保存時は必ず「<span className="text-red-600 underline">CSV UTF-8 (コンマ区切り)</span>」形式を選択してください。<br/>
                                                通常のCSVで保存すると文字化けの原因になります。
                                            </AlertDescription>
                                        </Alert>

                                        <div
                                            className={cn(
                                                "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 bg-white",
                                                isDragging ? "border-primary bg-primary/5 scale-[0.99]" : "border-slate-300 hover:border-primary hover:bg-slate-50"
                                            )}
                                            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                            onDragLeave={() => setIsDragging(false)}
                                            onDrop={handleDrop}
                                            onClick={() => fileInputRef.current?.click()}
                                        >
                                            <Upload className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                                            <p className="text-sm font-bold text-slate-600">クリックしてCSVファイルを選択</p>
                                            <p className="text-xs text-slate-400 mt-1">または、ここにドラッグ＆ドロップ</p>
                                        </div>
                                    </div>
                                )}

                                {step === "preview" && (
                                    <>
                                        <div className="flex-1 overflow-auto border rounded-lg bg-white my-2 relative">
                                            <Table style={{ minWidth: "800px" }}>
                                                <TableHeader className="bg-slate-50 sticky top-0 z-10">
                                                    <TableRow>
                                                        <TableHead className="w-[100px]">判定結果</TableHead>
                                                        <TableHead className="min-w-[120px]">名前</TableHead>
                                                        <TableHead className="min-w-[120px]">生年月日</TableHead>
                                                        <TableHead className="min-w-[200px]">保護者メール</TableHead>
                                                        <TableHead className="min-w-[150px]">グループ</TableHead>
                                                        <TableHead className="w-[50px]"></TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {previewData.map((row) => (
                                                        <TableRow key={row.idx} className={cn(row.error ? "bg-red-50" : row.warning ? "bg-amber-50" : "")}>
                                                            <TableCell className="p-2 align-top">
                                                                <div className="flex flex-col items-start gap-1">
                                                                    <CommandBadge cmd={row.command} />
                                                                    {row.error && <span className="text-[10px] text-red-500 font-bold leading-tight">{row.error}</span>}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="p-2 align-top">
                                                                <div className="font-bold text-sm text-slate-700">{row.name}</div>
                                                                {row.warning && <div className="text-[10px] text-amber-600 mt-0.5 flex items-center gap-1"><AlertTriangle className="h-3 w-3" />{row.warning}</div>}
                                                                {row.command === 'edit' && <div className="text-[10px] text-green-600 flex items-center gap-1"><Check className="h-3 w-3" /> 一致確認</div>}
                                                            </TableCell>
                                                            <TableCell className="p-2 align-top text-sm font-mono">
                                                                {row.birthday}
                                                            </TableCell>
                                                            <TableCell className="p-2 align-top text-sm">
                                                                {row.parentEmail || <span className="text-slate-300">-</span>}
                                                            </TableCell>
                                                            <TableCell className="p-2 align-top text-xs text-slate-500">
                                                                {row.groupNames}
                                                            </TableCell>
                                                            <TableCell className="p-2 align-top">
                                                                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500" onClick={() => handleDeleteRow(row.idx)}>
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>

                                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
                                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                                <Label htmlFor="csv-expires" className="text-xs font-bold text-slate-500 flex items-center gap-1 whitespace-nowrap">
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
                                            <Button onClick={handleSubmit} disabled={isProcessing || previewData.filter(d => !d.error).length === 0} className="font-bold rounded-xl px-8">
                                                {isProcessing ? (
                                                    <>
                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                        処理中 ({processingProgress}%)
                                                    </>
                                                ) : (
                                                    "処理を実行"
                                                )}
                                            </Button>
                                        </DialogFooter>
                                    </>
                                )}

                                {step === "result" && (
                                    <>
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
                                            <Button onClick={() => setIsOpen(false)} className="w-full sm:w-auto font-bold rounded-xl">閉じる</Button>
                                        </DialogFooter>
                                    </>
                                )}
                            </TabsContent>
                        </Tabs>
                    </DialogContent>
                </Dialog>

                <input type="file" ref={fileInputRef} accept=".csv" className="hidden" onChange={handleFileChange} />
            </div>
        </>
    );
}