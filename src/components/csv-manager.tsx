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
import { FileUp, Loader2, Download, Copy, FileSpreadsheet, Check, Upload, Trash2, Clock, Filter, ChevronsUpDown, X } from "lucide-react";
import { bulkManageMembers } from "@/actions/member-invite-actions";
import { toast } from "sonner";
import { Member, Group } from "@/types/app";
import { cn } from "@/lib/utils";
import { GradeConfig, getGradeLabel } from "@/lib/grade-logic";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { TEAM_CATEGORY, MEMBER_STATUS } from "@/lib/constants";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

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
    error?: string;
    warning?: string;
};

// --- MultiSelect Component ---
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

export function CsvManager({ teamId, members, groups, fMonth, fDay, gradeConfig, teamCategory, baseGraduationAge }: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<"export" | "import">("export");

    // Import States
    const [step, setStep] = useState<"guide" | "preview" | "result">("guide");
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [previewData, setPreviewData] = useState<PreviewRow[]>([]);
    const [inviteResult, setInviteResult] = useState<{ email: string; url: string; names: string[] }[] | null>(null);
    const [expiresIn, setExpiresIn] = useState("30");

    // Export Filter States (Array for MultiSelect)
    const [filterStatus, setFilterStatus] = useState<string>("active"); // ステータスは排他でOKとするが、必要なら配列化
    const [filterRoles, setFilterRoles] = useState<string[]>([]);
    const [filterGrades, setFilterGrades] = useState<string[]>([]);
    const [filterGroupIds, setFilterGroupIds] = useState<string[]>([]);

    // グループ名マップ
    const groupMap = useMemo(() => {
        return new Map(groups.map(g => [g.id, g.name]));
    }, [groups]);

    // 学年リスト生成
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

    // エクスポート実行
    const handleExport = async () => {
        const Papa = (await import("papaparse")).default;

        // フィルタリング
        const filteredMembers = members.filter(m => {
            // ステータス (Active / Archived / All)
            if (filterStatus !== "all") {
                if (filterStatus === "active" && m.status !== MEMBER_STATUS.ACTIVE) return false;
                if (filterStatus === "archived" && m.status !== MEMBER_STATUS.ARCHIVED) return false;
            }

            // 属性 (Multiple)
            if (filterRoles.length > 0) {
                const isStaff = m.role && m.role !== 'general';
                const isPlayer = !m.role || m.role === 'general';
                
                // どちらか一方でもマッチすればOK
                let roleMatch = false;
                if (filterRoles.includes("staff") && isStaff) roleMatch = true;
                if (filterRoles.includes("player") && isPlayer) roleMatch = true;
                
                if (!roleMatch) return false;
            }

            // 学年 (Multiple)
            if (filterGrades.length > 0 && teamCategory === TEAM_CATEGORY.SCHOOL) {
                const label = getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay);
                if (!filterGrades.includes(label)) return false;
            }

            // グループ (Multiple)
            // 選択されたグループの「いずれか」に所属していればOKとする (OR条件)
            if (filterGroupIds.length > 0) {
                const memberGroupIds = m.group_ids || [];
                // 共通部分があるか
                const hasCommon = memberGroupIds.some(id => filterGroupIds.includes(id));
                if (!hasCommon) return false;
            }

            return true;
        });

        if (filteredMembers.length === 0) {
            toast.error("条件に一致するメンバーがいません");
            return;
        }

        const data = filteredMembers.map(m => {
            const groupNames = m.group_ids?.map(gid => groupMap.get(gid)).filter(Boolean).join(", ") || "";
            const gradeLabel = teamCategory === TEAM_CATEGORY.SCHOOL
                ? getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay)
                : "-";

            return {
                ID: m.id,
                名前: m.name,
                ステータス: m.status === 'active' ? '現役' : 'アーカイブ',
                属性: m.role && m.role !== 'general' ? `スタッフ(${m.role})` : '選手',
                学年: gradeLabel,
                グループ: groupNames,
                生年月日: m.birthday || "",
                保護者メール: m.email || "",
                _連携コード: m.claim_code,
                _連携状態: m.family_id ? "連携済" : "未連携"
            };
        });

        const csv = Papa.unparse(data);
        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        const dateStr = new Date().toISOString().split('T')[0];
        link.setAttribute("download", `members_export_${filterStatus}_${dateStr}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success(`${filteredMembers.length}件を出力しました`);
    };

    const handleDownloadTemplate = async () => {
        const Papa = (await import("papaparse")).default;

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

    const processFile = async (file: File) => {
        setIsImporting(true);
        const Papa = (await import("papaparse")).default;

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
        // フィルターステートは維持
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
                            {isImporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
                            CSV管理
                        </Button>
                    </DialogTrigger>

                    <DialogContent className="w-full max-w-[95vw] sm:max-w-[800px] max-h-[90vh] flex flex-col p-6 rounded-2xl">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-xl">
                                <FileSpreadsheet className="h-6 w-6 text-green-600" />
                                メンバーCSV管理
                            </DialogTitle>
                            <DialogDescription>
                                メンバーのエクスポート、またはCSVによる一括編集が可能です。
                            </DialogDescription>
                        </DialogHeader>

                        <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as any)} className="flex-1 flex flex-col overflow-hidden mt-2">
                            <TabsList className="grid w-full grid-cols-2 mb-4 bg-slate-100 p-1">
                                <TabsTrigger value="export" className="rounded-lg font-bold">エクスポート (ダウンロード)</TabsTrigger>
                                <TabsTrigger value="import" className="rounded-lg font-bold">インポート (追加・編集・削除)</TabsTrigger>
                            </TabsList>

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
                                            <MultiSelect
                                                title="属性"
                                                options={roleOptions}
                                                selected={filterRoles}
                                                onChange={setFilterRoles}
                                            />
                                        </div>

                                        {teamCategory === TEAM_CATEGORY.SCHOOL && (
                                            <div className="space-y-2">
                                                <Label className="text-xs font-bold text-slate-500">学年 (複数選択可)</Label>
                                                <MultiSelect
                                                    title="学年"
                                                    options={gradeOptions}
                                                    selected={filterGrades}
                                                    onChange={setFilterGrades}
                                                />
                                            </div>
                                        )}

                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold text-slate-500">グループ (複数選択可)</Label>
                                            <MultiSelect
                                                title="グループ"
                                                options={groupOptions}
                                                selected={filterGroupIds}
                                                onChange={setFilterGroupIds}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end pt-4">
                                    <Button onClick={handleExport} className="w-full sm:w-auto font-bold gap-2 h-12 rounded-xl bg-primary hover:bg-primary/90 shadow-md">
                                        <Download className="h-5 w-5" /> CSVをダウンロード
                                    </Button>
                                </div>
                            </TabsContent>

                            <TabsContent value="import" className="flex-1 flex flex-col overflow-hidden mt-0">
                                {step === "guide" && (
                                    <div className="space-y-4 flex-1 overflow-y-auto px-1">
                                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-sm space-y-3">
                                            <p className="font-bold text-slate-700">【使い方】</p>
                                            <ol className="list-decimal pl-5 text-slate-600 space-y-1.5">
                                                <li>現在のメンバーを<strong>エクスポート</strong>します（IDが含まれます）。</li>
                                                <li>CSVファイルを編集します。
                                                    <ul className="list-disc pl-5 mt-1 text-xs space-y-1 text-slate-500">
                                                        <li><strong>編集:</strong> 内容を書き換え、操作列を「edit」または空欄に。ID必須。</li>
                                                        <li><strong>削除:</strong> 操作列を「delete」に。ID必須。</li>
                                                        <li><strong>追加:</strong> 新しい行を追加し、IDは空欄、操作列を「add」または空欄に。</li>
                                                    </ul>
                                                </li>
                                                <li>編集したファイルをアップロードします。</li>
                                            </ol>
                                            <div className="pt-2 flex gap-2">
                                                <Button variant="outline" size="sm" onClick={() => { setActiveTab("export"); toast.info("フィルターを設定してダウンロードしてください"); }} className="text-xs">
                                                    エクスポート画面へ
                                                </Button>
                                                <Button variant="ghost" size="sm" onClick={handleDownloadTemplate} className="text-slate-400 text-xs hover:text-primary">
                                                    <FileSpreadsheet className="mr-1 h-3 w-3" /> 空のテンプレートをDL
                                                </Button>
                                            </div>
                                        </div>

                                        <div
                                            className={cn(
                                                "border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200",
                                                isDragging ? "border-primary bg-primary/5 scale-[0.99]" : "border-slate-300 hover:border-primary hover:bg-slate-50"
                                            )}
                                            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                            onDragLeave={() => setIsDragging(false)}
                                            onDrop={handleDrop}
                                            onClick={() => fileInputRef.current?.click()}
                                        >
                                            <Upload className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                                            <p className="text-sm font-bold text-slate-600">クリックしてファイルを選択</p>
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
                                            <Button variant="ghost" onClick={reset} className="rounded-xl">戻る</Button>
                                            <Button onClick={handleSubmit} disabled={isProcessing || previewData.filter(d => !d.error).length === 0} className="font-bold rounded-xl px-8">
                                                {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                                処理を実行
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