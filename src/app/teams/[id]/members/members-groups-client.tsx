"use client";

import { useState, useMemo, useOptimistic, startTransition } from "react";
import { UnifiedMember } from "@/types/app";
import { MEMBER_STATUS, TEAM_CATEGORY } from "@/lib/constants";
import { useConfirm } from "@/components/confirm-dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserPlus, RefreshCw, FolderOpen, Filter, Menu } from "lucide-react";
import { CsvManager } from "@/components/csv-manager";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getCurrentFiscalYear, GradeConfig } from "@/lib/grade-logic";
import { filterRosterView, nextYearGradePreview, rosterGroupCounts, UNKNOWN_GRADE_FILTER } from "@/lib/roster-view";
import { Database } from "@/types/supabase";
import { toast } from "sonner";
import { syncAllTeamMembersGroups, unarchiveMember } from "./actions";

import { GroupList } from "./group-list";
import { MemberList } from "./member-list";
import { MemberDialog } from "@/components/member-dialog";
import { GroupDialog } from "./group-dialog";
import { InvitationManagerDialog } from "./invitation-manager-dialog";
import { InvitationData } from "@/actions/member-invite-actions";
import { MemberOptimisticAction, GroupOptimisticAction } from "./types";
import { RosterConnectedView, type SuppliedNextRoster } from "@/components/attendance-next/roster-connected-view";

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    teamId: string;
    teamName: string;
    initialGroups: Group[];
    initialMembers: UnifiedMember[];
    gradeConfig: GradeConfig[];
    teamCategory: string;
    fMonth: number;
    fDay: number;
    baseGraduationAge?: number;
    invitations: InvitationData[];
    nextRoster?: SuppliedNextRoster;
};

/** The normal route keeps its existing members/actions unless its approved upstream source
 * supplies a separate next-model result. Never combine new row IDs with legacy writes. */
export function MembersGroupsClient(props:Props) {
    if (props.nextRoster) {
        const {result} = props.nextRoster;
        if (result.state === "ready" && result.value.teamId !== props.teamId) {
            return <p role="status">このチームの名簿はまだ取得できていません。</p>;
        }
        return <RosterConnectedView roster={props.nextRoster}/>;
    }
    return <CurrentMembersGroupsClient {...props}/>;
}

function CurrentMembersGroupsClient({
    teamId,
    teamName,
    initialGroups,
    initialMembers,
    gradeConfig,
    teamCategory,
    fMonth,
    fDay,
    baseGraduationAge = 12,
    invitations
}: Props) {
    const confirm = useConfirm();
    const hasPlayers = initialMembers.some(m =>
        m.status === MEMBER_STATUS.ACTIVE && (m.role === 'general' || !m.role)
    );
    
    const [currentTab, setCurrentTab] = useState<"player" | "staff" | "all">(hasPlayers ? "player" : "all");

    const [showArchived, setShowArchived] = useState(false);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterGrade, setFilterGrade] = useState<string>("all");
    const [isSyncing, setIsSyncing] = useState(false);
    const [showYearPreview, setShowYearPreview] = useState(false);
    const currentFiscalYear = getCurrentFiscalYear(fMonth, fDay);

    const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false);
    const [editMember, setEditMember] = useState<UnifiedMember | null>(null);
    const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
    const [editingGroup, setEditingGroup] = useState<Group | null>(null);
    
    // シート（モバイル用グループメニュー）の開閉状態
    const [isGroupSheetOpen, setIsGroupSheetOpen] = useState(false);

    // --- Optimistic UI ---
    const [optimisticMembers, setOptimisticMembers] = useOptimistic(
        initialMembers,
        (state, action: MemberOptimisticAction) => {
            switch (action.type) {
                case "create":
                    return [...state, action.member];
                case "update":
                    return state.map(m => m.id === action.member.id ? action.member : m);
                case "delete":
                    return state.filter(m => m.id !== action.id);
                case "archive":
                    return state.map(m => m.id === action.id ? { ...m, status: MEMBER_STATUS.ARCHIVED } : m);
                default:
                    return state;
            }
        }
    );

    const handleOptimisticMemberUpdate = (action: MemberOptimisticAction) => {
        startTransition(() => {
            setOptimisticMembers(action);
        });
    };

    const [optimisticGroups, setOptimisticGroups] = useOptimistic(
        initialGroups,
        (state, action: GroupOptimisticAction) => {
            switch (action.type) {
                case "create":
                    return [...state, action.group].sort((a, b) => a.name.localeCompare(b.name));
                case "update":
                    return state.map(g => g.id === action.group.id ? action.group : g).sort((a, b) => a.name.localeCompare(b.name));
                case "delete":
                    return state.filter(g => g.id !== action.id);
                default:
                    return state;
            }
        }
    );

    const handleOptimisticGroupUpdate = (action: GroupOptimisticAction) => {
        startTransition(() => {
            setOptimisticGroups(action);
        });
    };
    // --------------------

    const groupCounts = useMemo(() =>
        rosterGroupCounts(optimisticMembers, optimisticGroups.map(group => group.id)),
    [optimisticGroups, optimisticMembers]);

    const effectiveGrade = currentTab === "staff" || showArchived ? "all" : filterGrade;
    const filteredMembers = useMemo(() => filterRosterView(optimisticMembers, {
        archived: showArchived, search: searchQuery, groupId: selectedGroupId,
        grade: effectiveGrade, role: currentTab
    }, teamCategory, currentFiscalYear, gradeConfig),
    [optimisticMembers, showArchived, searchQuery, selectedGroupId, effectiveGrade, currentTab, teamCategory, gradeConfig, currentFiscalYear]);

    const yearPreview = useMemo(() => showYearPreview && teamCategory === TEAM_CATEGORY.SCHOOL
        ? nextYearGradePreview(optimisticMembers, currentFiscalYear, gradeConfig) : null,
    [showYearPreview, teamCategory, optimisticMembers, currentFiscalYear, gradeConfig]);

    const activeMembersCount = useMemo(() => {
        return optimisticMembers.filter(m => m.status !== MEMBER_STATUS.ARCHIVED).length;
    }, [optimisticMembers]);

    const handleCreateMember = () => {
        setEditMember(null);
        setIsMemberDialogOpen(true);
    };

    const handleEditMember = (member: UnifiedMember) => {
        setEditMember(member);
        setIsMemberDialogOpen(true);
    };

    const handleCreateGroup = () => {
        setEditingGroup(null);
        setIsGroupDialogOpen(true);
    };

    const handleQuickRestore = async (member: UnifiedMember) => {
        if (!(await confirm({
            title: "メンバーの復元",
            description: `${member.name} を復元しますか？`,
            confirmText: "復元する",
        }))) return;
        const restoredMember = { ...member, status: MEMBER_STATUS.ACTIVE };
        handleOptimisticMemberUpdate({ type: "update", member: restoredMember });
        toast.success("復元しました");
        const res = await unarchiveMember(member.id, teamId);
        if (res?.error) {
            toast.error(res.error);
        }
    };

    const handleSyncGroups = async () => {
        if (!(await confirm({
            title: "グループ所属の再計算",
            description: "全メンバーのグループ所属を再計算しますか？",
            confirmText: "再計算する",
        }))) return;
        setIsSyncing(true);
        try {
            const res = await syncAllTeamMembersGroups(teamId);
            if (res.error) toast.error(res.error);
            else toast.success(`同期完了: ${res.count}名`);
        } catch (e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("同期に失敗しました");
        } finally {
            setIsSyncing(false);
        }
    };

    const selectedGroupName = selectedGroupId
        ? optimisticGroups.find(g => g.id === selectedGroupId)?.name ?? "グループ"
        : "全員";

    const groupListProps = {
        groups: optimisticGroups,
        selectedGroupId: selectedGroupId,
        onSelectGroup: (id: string | null) => {
            setSelectedGroupId(id);
            // モバイルで選択したらシートを閉じる
            if (window.innerWidth < 1280) {
                setIsGroupSheetOpen(false);
            }
        },
        teamId: teamId,
        totalActiveMembers: activeMembersCount,
        showArchived: showArchived,
        groupCounts: groupCounts,
        onToggleArchived: () => {
            setShowArchived(!showArchived);
            setSelectedGroupId(null);
            setFilterGrade("all");
            // アーカイブ切り替え時も閉じる
            if (window.innerWidth < 1280) {
                setIsGroupSheetOpen(false);
            }
        },
        onOpenCreateDialog: handleCreateGroup,
        onEditGroup: (group: Group) => {
            setEditingGroup(group);
            setIsGroupDialogOpen(true);
        },
        onOptimisticUpdate: handleOptimisticGroupUpdate
    };

    return (
        // 高さを画面内に収め、内部スクロールを有効にする
        // 修正: xl:flex-row (1280px以上で横並び)
        <div className="flex flex-col xl:flex-row gap-4 md:gap-6 text-left w-full h-[calc(100vh-140px)] overflow-hidden pb-2">

            {/* PC用: 左サイドバーとして常時表示 */}
            {/* 修正: xl:flex (1280px以上で表示) */}
            <div className="hidden xl:flex w-72 flex-shrink-0 flex-col gap-2 h-full">
                <GroupList {...groupListProps} />
            </div>

            {/* モバイル用: 左から出てくるドロワー (Sheet) */}
            <Sheet open={isGroupSheetOpen} onOpenChange={setIsGroupSheetOpen}>
                <SheetContent side="left" className="p-0 w-[85vw] sm:w-[350px]">
                    <SheetHeader className="sr-only"><SheetTitle>グループ管理</SheetTitle></SheetHeader>
                    {/* Sheet内で高さを確保し、GroupListを表示 */}
                    <div className="h-full pt-10">
                        <GroupList {...groupListProps} className="h-full rounded-none border-0 shadow-none" />
                    </div>
                </SheetContent>
            </Sheet>

            {/* メインエリア */}
            <Card className="flex-1 flex flex-col border-0 shadow-soft rounded-3xl overflow-hidden bg-white h-full max-w-full">
                {/* ツールバー */}
                <div className="p-4 border-b bg-white space-y-3 flex-shrink-0 z-10 w-full">
                    
                    {/* タブと同期ボタン */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Tabs value={currentTab} onValueChange={(v) => setCurrentTab(v as any)} className="w-full sm:w-auto"> {/* eslint-disable-line @typescript-eslint/no-explicit-any */}
                            <TabsList className="grid grid-cols-3 w-full sm:w-[300px]">
                                <TabsTrigger value="player">選手</TabsTrigger>
                                <TabsTrigger value="staff">スタッフ</TabsTrigger>
                                <TabsTrigger value="all">全員</TabsTrigger>
                            </TabsList>
                        </Tabs>

                        <div className="flex items-center gap-2 ml-auto sm:ml-0">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleSyncGroups}
                                disabled={isSyncing}
                                className="text-slate-400 hover:text-primary h-8 w-8 p-0 rounded-full"
                                title="グループ所属を自動修復"
                            >
                                <RefreshCw className={isSyncing ? "animate-spin h-4 w-4" : "h-4 w-4"} />
                            </Button>

                            {showArchived && (
                                <Badge variant="outline" className="h-8 px-3 bg-amber-50 text-amber-600 border-amber-200 whitespace-nowrap">
                                    アーカイブ表示中
                                </Badge>
                            )}
                        </div>
                    </div>

                    {/* モバイル用グループボタン & 検索 & 学年フィルタ */}
                    <div className="flex flex-col sm:flex-row gap-2 w-full">
                        {/* 修正: xl:hidden (1280px未満で表示) */}
                        <Button
                            variant="outline"
                            onClick={() => setIsGroupSheetOpen(true)}
                            className="xl:hidden w-full sm:w-auto justify-between border-slate-200 text-slate-700 bg-slate-50/50 h-10"
                        >
                            <span className="flex items-center gap-2">
                                <FolderOpen size={16} className="text-primary" />
                                <span className="font-bold truncate max-w-[120px]">
                                    {selectedGroupName}
                                </span>
                            </span>
                            <Menu size={16} className="text-slate-400" />
                        </Button>

                        <div className="flex gap-2 flex-1 w-full min-w-0">
                            <div className="relative flex-1">
                                <Input
                                    placeholder="名前で検索..."
                                    className="rounded-xl h-10 w-full pl-9"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                                <Filter className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                            </div>

                            {!showArchived && teamCategory === TEAM_CATEGORY.SCHOOL && currentTab !== "staff" && (
                                <Select value={filterGrade} onValueChange={setFilterGrade}>
                                    <SelectTrigger className="w-[100px] rounded-xl h-10 border-slate-200 shrink-0">
                                        <SelectValue placeholder="学年" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">全学年</SelectItem>
                                        {gradeConfig.map(g => (
                                            <SelectItem key={g.offset} value={g.label}>{g.label}</SelectItem>
                                        ))}
                                        <SelectItem value="OB/OG">OB/OG</SelectItem>
                                        <SelectItem value={UNKNOWN_GRADE_FILTER}>未設定</SelectItem>
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                    </div>

                    {/* アクションボタン群 */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 sm:border-0 sm:pt-0">
                        <InvitationManagerDialog teamId={teamId} teamName={teamName} invitations={invitations} />

                        <CsvManager
                            teamId={teamId}
                            members={initialMembers}
                            groups={optimisticGroups}
                            fMonth={fMonth}
                            fDay={fDay}
                            gradeConfig={gradeConfig}
                            teamCategory={teamCategory}
                            baseGraduationAge={baseGraduationAge}
                        />
                        {teamCategory === TEAM_CATEGORY.SCHOOL && !showArchived && (
                            <Button variant="outline" size="sm" className="h-10" aria-expanded={showYearPreview}
                                aria-controls="roster-next-year" onClick={() => setShowYearPreview(value => !value)}>
                                次年度の学年
                            </Button>
                        )}
                        <Button onClick={handleCreateMember} className="rounded-xl font-bold h-10 shadow-md whitespace-nowrap bg-primary hover:bg-primary/90">
                            <UserPlus size={16} className="mr-2" /> 追加
                        </Button>
                    </div>
                    {yearPreview && !showArchived && (
                        <section id="roster-next-year" className="border rounded-lg p-3 space-y-2" aria-label="次年度の学年">
                            <div className="flex justify-between flex-wrap gap-2 items-center">
                                <h2 className="text-sm font-semibold">{yearPreview.currentYear}年度 → {yearPreview.nextYear}年度</h2>
                                <Button variant="ghost" size="sm" onClick={() => setShowYearPreview(false)}>閉じる</Button>
                            </div>
                            <p className="text-xs text-muted-foreground">現行在籍の選手 {yearPreview.projections.length}名・学年未設定 {yearPreview.unknown}名。次年度の在籍や卒業を確定するものではありません。</p>
                            <ul className="max-h-28 overflow-y-auto text-sm divide-y">
                                {yearPreview.projections.map(row => (
                                    <li key={row.id} className="flex justify-between gap-2 py-1">
                                        <span className="truncate">{row.name}</span>
                                        <span className="shrink-0">{row.current} → {row.next}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                    <div className="flex justify-between items-center text-xs text-muted-foreground">
                        <span role="status">{filteredMembers.length}名を表示</span>
                        {(searchQuery || filterGrade !== "all" || selectedGroupId) && (
                            <Button variant="ghost" size="sm" className="h-7" onClick={() => {
                                setSearchQuery(""); setSelectedGroupId(null); setFilterGrade("all");
                            }}>絞り込みを解除</Button>
                        )}
                    </div>
                </div>

                {/* テーブル部分: コンテナの高さを確保してスクロールさせる */}
                <div className="flex-1 w-full relative bg-slate-50/30 overflow-hidden">
                    <MemberList
                        members={filteredMembers}
                        groups={optimisticGroups}
                        teamName={teamName}
                        teamCategory={teamCategory}
                        gradeConfig={gradeConfig}
                        fMonth={fMonth}
                        fDay={fDay}
                        onEditMember={handleEditMember}
                        onQuickRestore={handleQuickRestore}
                    />
                </div>
            </Card>

            <MemberDialog
                open={isMemberDialogOpen}
                onOpenChange={setIsMemberDialogOpen}
                member={editMember}
                teamId={teamId}
                teamCategory={teamCategory}
                gradeConfig={gradeConfig}
                groups={optimisticGroups}
                fMonth={fMonth}
                fDay={fDay}
                baseGraduationAge={baseGraduationAge}
                onOptimisticUpdate={handleOptimisticMemberUpdate}
            />

            <GroupDialog
                open={isGroupDialogOpen}
                onOpenChange={setIsGroupDialogOpen}
                teamId={teamId}
                groups={optimisticGroups}
                gradeConfig={gradeConfig}
                teamCategory={teamCategory}
                editingGroup={editingGroup}
                onOptimisticUpdate={handleOptimisticGroupUpdate}
            />
        </div>
    );
}
