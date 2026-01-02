"use client";

import { useState, useEffect, useMemo } from "react";
import { MembersPageProps, MemberWithGroups, TeamUser } from "./types";
import { MEMBER_STATUS } from "@/lib/constants";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserPlus, UserCog, Users as UsersIcon } from "lucide-react";
import { CsvManager } from "@/components/csv-manager";
import { createClient } from "@/utils/supabase/client";

// Sub Components
import { GroupList } from "./group-list";
import { MemberList } from "./member-list";
import { TeamUserList } from "./team-user-list";
import { MemberDialog } from "./member-dialog";
import { RoleDialog } from "./role-dialog";
import { GroupDialog } from "./group-dialog";

export function MembersGroupsClient({
    teamId,
    initialGroups,
    initialMembers,
    initialTeamUsers,
    gradeConfig,
    teamCategory,
    fMonth,
    fDay
}: MembersPageProps) {
    const [viewMode, setViewMode] = useState<"members" | "roles">("members");
    const [showArchived, setShowArchived] = useState(false);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [currentUserId, setCurrentUserId] = useState<string>("");

    // Dialog States
    const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false);
    const [editMember, setEditMember] = useState<MemberWithGroups | null>(null);

    const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false);
    const [selectedStaff, setSelectedStaff] = useState<TeamUser | null>(null);

    const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);

    useEffect(() => {
        const supabase = createClient();
        supabase.auth.getUser().then(({ data }) => {
            if (data.user) setCurrentUserId(data.user.id);
        });
    }, []);

    // Filter Logic
    const filteredMembers = useMemo(() => {
        return initialMembers.filter((m) => {
            const isStatusMatch = showArchived
                ? m.status === MEMBER_STATUS.ARCHIVED
                : m.status !== MEMBER_STATUS.ARCHIVED;

            const matchSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase());
            const matchGroup = selectedGroupId ? m.group_ids.includes(selectedGroupId) : true;

            return isStatusMatch && matchSearch && matchGroup;
        });
    }, [initialMembers, showArchived, searchQuery, selectedGroupId]);

    const activeMembersCount = useMemo(() => {
        return initialMembers.filter(m => m.status !== MEMBER_STATUS.ARCHIVED).length;
    }, [initialMembers]);

    // Handlers
    const handleCreateMember = () => {
        setEditMember(null);
        setIsMemberDialogOpen(true);
    };

    const handleEditMember = (member: MemberWithGroups) => {
        setEditMember(member);
        setIsMemberDialogOpen(true);
    };

    const handleEditRole = (user: TeamUser) => {
        setSelectedStaff(user);
        setIsRoleDialogOpen(true);
    };

    return (
        <div className="h-[calc(100vh-200px)] min-h-[600px] flex flex-col text-left">
            {/* View Switcher */}
            <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "members" | "roles")} className="mb-4">
                <TabsList className="bg-white p-1 rounded-xl border grid grid-cols-2 w-full sm:w-auto shadow-sm">
                    <TabsTrigger value="members" className="rounded-lg font-bold">
                        <UsersIcon size={16} className="mr-2" />選手
                    </TabsTrigger>
                    <TabsTrigger value="roles" className="rounded-lg font-bold">
                        <UserCog size={16} className="mr-2" />スタッフ
                    </TabsTrigger>
                </TabsList>
            </Tabs>

            <div className="flex flex-col lg:flex-row gap-6 flex-1 overflow-hidden">

                {/* Left Sidebar: Groups */}
                <GroupList
                    groups={initialGroups}
                    selectedGroupId={selectedGroupId}
                    onSelectGroup={setSelectedGroupId}
                    teamId={teamId}
                    totalActiveMembers={activeMembersCount}
                    showArchived={showArchived}
                    onToggleArchived={() => {
                        setShowArchived(!showArchived);
                        setSelectedGroupId(null);
                    }}
                    onOpenCreateDialog={() => setIsGroupDialogOpen(true)}
                />

                {/* Right Main Content */}
                <Card className="flex-1 flex flex-col border-0 shadow-soft rounded-3xl overflow-hidden bg-white">
                    <div className="p-4 border-b flex flex-wrap gap-3 items-center bg-white">
                        <Input
                            placeholder="名前で検索..."
                            className="rounded-xl h-11 flex-1 min-w-[150px]"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />

                        {viewMode === "members" && !showArchived && (
                            <>
                                <CsvManager teamId={teamId} members={initialMembers} />
                                <Button onClick={handleCreateMember} className="rounded-xl font-bold h-11">
                                    <UserPlus size={16} className="mr-2" />追加
                                </Button>
                            </>
                        )}

                        {showArchived && (
                            <Badge variant="outline" className="h-11 px-4 bg-amber-50 text-amber-600 border-amber-200">
                                アーカイブ表示中
                            </Badge>
                        )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
                        {viewMode === "members" ? (
                            <MemberList
                                members={filteredMembers}
                                teamCategory={teamCategory}
                                gradeConfig={gradeConfig}
                                fMonth={fMonth}
                                fDay={fDay}
                                onEditMember={handleEditMember}
                            />
                        ) : (
                            <TeamUserList
                                users={initialTeamUsers}
                                currentUserId={currentUserId}
                                onEditRole={handleEditRole}
                            />
                        )}
                    </div>
                </Card>
            </div>

            {/* Dialogs */}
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
            />

            <RoleDialog
                open={isRoleDialogOpen}
                onOpenChange={setIsRoleDialogOpen}
                user={selectedStaff}
                teamId={teamId}
            />

            <GroupDialog
                open={isGroupDialogOpen}
                onOpenChange={setIsGroupDialogOpen}
                teamId={teamId}
            />
        </div>
    );
}