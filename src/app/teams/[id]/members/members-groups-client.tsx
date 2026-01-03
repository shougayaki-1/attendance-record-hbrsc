"use client";

import { useState, useMemo } from "react";
import { UnifiedMember } from "@/types/app";
import { MEMBER_STATUS, TEAM_CATEGORY } from "@/lib/constants";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserPlus, RefreshCw } from "lucide-react";
import { CsvManager } from "@/components/csv-manager";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { Database } from "@/types/supabase";
import { toast } from "sonner";
import { syncAllTeamMembersGroups } from "./actions";

import { GroupList } from "./group-list";
import { MemberList } from "./member-list";
import { MemberDialog } from "./member-dialog";
import { GroupDialog } from "./group-dialog";
import { InvitationManagerDialog, InvitationData } from "./invitation-manager-dialog";

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    teamId: string;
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

    // グループごとの人数集計 (現役メンバーのみ)
    const groupCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        // 初期化
        initialGroups.forEach(g => counts[g.id] = 0);

        // 集計
        initialMembers.forEach(m => {
            if (m.status !== MEMBER_STATUS.ACTIVE) return;
            m.group_ids?.forEach(gid => {
                if (counts[gid] !== undefined) {
                    counts[gid]++;
                }
            });
        });
        return counts;
    }, [initialGroups, initialMembers]);

    const filteredMembers = useMemo(() => {
        return initialMembers.filter((m) => {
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
    }, [initialMembers, showArchived, searchQuery, selectedGroupId, filterGrade, currentTab, teamCategory, gradeConfig, fMonth, fDay]);

    const activeMembersCount = useMemo(() => {
        return initialMembers.filter(m => m.status !== MEMBER_STATUS.ARCHIVED).length;
    }, [initialMembers]);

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

    return (
        // ★修正: 高さ計算を調整 (140px -> 280px) して画面内に収める
        <div className="h-[calc(100vh-280px)] min-h-[500px] flex flex-col lg:flex-row gap-6 text-left">

            <div className="w-full lg:w-72 flex-shrink-0 flex flex-col gap-2 h-full">
                <GroupList
                    groups={initialGroups}
                    selectedGroupId={selectedGroupId}
                    onSelectGroup={setSelectedGroupId}
                    teamId={teamId}
                    totalActiveMembers={activeMembersCount}
                    showArchived={showArchived}
                    groupCounts={groupCounts}
                    onToggleArchived={() => {
                        setShowArchived(!showArchived);
                        setSelectedGroupId(null);
                        setFilterGrade("all");
                    }}
                    onOpenCreateDialog={handleCreateGroup}
                    onEditGroup={(group) => {
                        setEditingGroup(group);
                        setIsGroupDialogOpen(true);
                    }}
                />
            </div>

            <Card className="flex-1 flex flex-col border-0 shadow-soft rounded-3xl overflow-hidden bg-white h-full">
                <div className="p-4 border-b bg-white space-y-4 flex-shrink-0 z-10">
                    <div className="flex flex-col gap-4">

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <Tabs value={currentTab} onValueChange={(v) => setCurrentTab(v as any)} className="w-full sm:w-auto">
                                <TabsList className="grid grid-cols-3 w-full sm:w-[300px]">
                                    <TabsTrigger value="player">選手</TabsTrigger>
                                    <TabsTrigger value="staff">スタッフ</TabsTrigger>
                                    <TabsTrigger value="all">全員</TabsTrigger>
                                </TabsList>
                            </Tabs>

                            <div className="flex items-center gap-2">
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

                        <div className="flex flex-wrap items-center gap-2 w-full">
                            <Input
                                placeholder="名前で検索..."
                                className="rounded-xl h-10 flex-1 min-w-[150px]"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />

                            {!showArchived && teamCategory === TEAM_CATEGORY.SCHOOL && currentTab !== "staff" && (
                                <Select value={filterGrade} onValueChange={setFilterGrade}>
                                    <SelectTrigger className="w-[110px] rounded-xl h-10 border-slate-200">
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

                            <div className="flex items-center gap-2 ml-auto pl-2 border-l border-slate-100">
                                <InvitationManagerDialog teamId={teamId} invitations={invitations} />

                                <CsvManager
                                    teamId={teamId}
                                    members={initialMembers}
                                    fMonth={fMonth}
                                    fDay={fDay}
                                    gradeConfig={gradeConfig}
                                    teamCategory={teamCategory}
                                    baseGraduationAge={baseGraduationAge}
                                />
                                <Button onClick={handleCreateMember} className="rounded-xl font-bold h-10 shadow-md whitespace-nowrap">
                                    <UserPlus size={16} className="mr-2" /> 追加
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-0 bg-slate-50/50">
                    <MemberList
                        members={filteredMembers}
                        groups={initialGroups}
                        teamCategory={teamCategory}
                        gradeConfig={gradeConfig}
                        fMonth={fMonth}
                        fDay={fDay}
                        onEditMember={handleEditMember}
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
                groups={initialGroups}
                fMonth={fMonth}
                fDay={fDay}
                baseGraduationAge={baseGraduationAge}
            />

            <GroupDialog
                open={isGroupDialogOpen}
                onOpenChange={setIsGroupDialogOpen}
                teamId={teamId}
                groups={initialGroups}
                gradeConfig={gradeConfig}
                teamCategory={teamCategory}
                editingGroup={editingGroup}
            />
        </div>
    );
}