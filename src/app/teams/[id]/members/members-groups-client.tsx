"use client";

import { useState, useMemo, useOptimistic, startTransition } from "react";
import { UnifiedMember } from "@/types/app";
import { MEMBER_STATUS, TEAM_CATEGORY } from "@/lib/constants";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserPlus, RefreshCw, FolderOpen, Filter } from "lucide-react";
import { CsvManager } from "@/components/csv-manager";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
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
};

export function MembersGroupsClient({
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
    const [currentTab, setCurrentTab] = useState<"player" | "staff" | "all">("player");
    const [showArchived, setShowArchived] = useState(false);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterGrade, setFilterGrade] = useState<string>("all");
    const [isSyncing, setIsSyncing] = useState(false);

    const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false);
    const [editMember, setEditMember] = useState<UnifiedMember | null>(null);
    const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
    const [editingGroup, setEditingGroup] = useState<Group | null>(null);
    const [isGroupSheetOpen, setIsGroupSheetOpen] = useState(false);

    // --- Optimistic UI for Members ---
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

    // --- Optimistic UI for Groups ---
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
    // ---------------------------------

    const groupCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        optimisticGroups.forEach(g => counts[g.id] = 0);
        optimisticMembers.forEach(m => {
            if (m.status !== MEMBER_STATUS.ACTIVE) return;
            m.group_ids?.forEach(gid => {
                if (counts[gid] !== undefined) {
                    counts[gid]++;
                }
            });
        });
        return counts;
    }, [optimisticGroups, optimisticMembers]);

    const filteredMembers = useMemo(() => {
        return optimisticMembers.filter((m) => {
            if (showArchived) {
                if (m.status !== MEMBER_STATUS.ARCHIVED) return false;
            } else {
                if (m.status === MEMBER_STATUS.ARCHIVED) return false;
            }

            const matchSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase());
            const matchGroup = selectedGroupId ? m.group_ids.includes(selectedGroupId) : true;

            let matchRole = true;
            if (currentTab === "staff") {
                matchRole = m.role !== 'general' && m.role !== null;
            } else if (currentTab === "player") {
                matchRole = m.role === 'general' || m.role === null;
            }

            let matchGrade = true;
            if (filterGrade !== "all" && teamCategory === TEAM_CATEGORY.SCHOOL) {
                const label = getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay);
                matchGrade = label === filterGrade;
            }

            return matchSearch && matchGroup && matchRole && matchGrade;
        });
    }, [optimisticMembers, showArchived, searchQuery, selectedGroupId, filterGrade, currentTab, teamCategory, gradeConfig, fMonth, fDay]);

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
        if (!confirm(`${member.name} を復元しますか？`)) return;

        // Optimistic Update
        const restoredMember = { ...member, status: MEMBER_STATUS.ACTIVE };
        handleOptimisticMemberUpdate({ type: "update", member: restoredMember });
        toast.success("復元しました");

        // Server Action
        const res = await unarchiveMember(member.id, teamId);
        if (res?.error) {
            toast.error(res.error);
        }
    };

    const handleSyncGroups = async () => {
        if (!confirm("全メンバーのグループ所属を再計算しますか？")) return;
        setIsSyncing(true);
        try {
            const res = await syncAllTeamMembersGroups(teamId);
            if (res.error) toast.error(res.error);
            else toast.success(`同期完了: ${res.count}名`);
        } catch (e) {
            toast.error("同期に失敗しました");
        } finally {
            setIsSyncing(false);
        }
    };

    const selectedGroupName = selectedGroupId
        ? optimisticGroups.find(g => g.id === selectedGroupId)?.name
        : "全員";

    const groupListProps = {
        groups: optimisticGroups,
        selectedGroupId: selectedGroupId,
        onSelectGroup: (id: string | null) => {
            setSelectedGroupId(id);
            setIsGroupSheetOpen(false);
        },
        teamId: teamId,
        totalActiveMembers: activeMembersCount,
        showArchived: showArchived,
        groupCounts: groupCounts,
        onToggleArchived: () => {
            setShowArchived(!showArchived);
            setSelectedGroupId(null);
            setFilterGrade("all");
            setIsGroupSheetOpen(false);
        },
        onOpenCreateDialog: handleCreateGroup,
        onEditGroup: (group: Group) => {
            setEditingGroup(group);
            setIsGroupDialogOpen(true);
        },
        onOptimisticUpdate: handleOptimisticGroupUpdate
    };

    return (
        <div className="h-[calc(100dvh-180px)] md:h-[calc(100vh-280px)] min-h-[500px] flex flex-col lg:flex-row gap-4 md:gap-6 text-left w-full overflow-hidden">

            <div className="hidden lg:flex w-72 flex-shrink-0 flex-col gap-2 h-full">
                <GroupList {...groupListProps} />
            </div>

            <Sheet open={isGroupSheetOpen} onOpenChange={setIsGroupSheetOpen}>
                <SheetContent side="left" className="p-0 w-[85vw] sm:w-[400px]">
                    <SheetHeader className="sr-only"><SheetTitle>グループ選択</SheetTitle></SheetHeader>
                    <GroupList {...groupListProps} className="h-full rounded-none border-0" />
                </SheetContent>
            </Sheet>

            <Card className="flex-1 flex flex-col border-0 shadow-soft rounded-3xl overflow-hidden bg-white h-full max-w-full">
                <div className="p-4 border-b bg-white space-y-4 flex-shrink-0 z-10 w-full">
                    <div className="flex flex-col gap-3 w-full">

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <Tabs value={currentTab} onValueChange={(v) => setCurrentTab(v as any)} className="w-full sm:w-auto">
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

                        {/* モバイル用: グループ選択ボタン & 検索バー */}
                        <div className="flex flex-wrap sm:flex-nowrap gap-2 w-full">

                            <Button
                                variant="outline"
                                onClick={() => setIsGroupSheetOpen(true)}
                                className="lg:hidden w-full sm:w-auto justify-between border-slate-200 text-slate-700 bg-slate-50/50"
                            >
                                <span className="flex items-center gap-2">
                                    <FolderOpen size={16} className="text-primary" />
                                    <span className="font-bold truncate max-w-[150px]">{selectedGroupName}</span>
                                </span>
                                <Filter size={14} className="text-slate-400" />
                            </Button>

                            <div className="flex flex-wrap gap-2 flex-1 w-full min-w-0">
                                <Input
                                    placeholder="名前で検索..."
                                    className="rounded-xl h-10 flex-1 min-w-[120px]"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />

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
                                members={initialMembers} // ここは初期ロード時の全メンバー
                                groups={optimisticGroups} // ★追加: 現在のグループ一覧を渡す
                                fMonth={fMonth}
                                fDay={fDay}
                                gradeConfig={gradeConfig}
                                teamCategory={teamCategory}
                                baseGraduationAge={baseGraduationAge}
                            />
                            <Button onClick={handleCreateMember} className="rounded-xl font-bold h-10 shadow-md whitespace-nowrap bg-primary hover:bg-primary/90">
                                <UserPlus size={16} className="mr-2" /> 追加
                            </Button>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto overflow-x-auto p-0 bg-slate-50/50 w-full relative">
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