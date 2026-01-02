"use client";

import { TeamUser } from "./types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Settings } from "lucide-react";
import { getRoleLabel } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Props = {
    users: TeamUser[];
    currentUserId: string;
    onEditRole: (user: TeamUser) => void;
};

export function TeamUserList({ users, currentUserId, onEditRole }: Props) {
    if (users.length === 0) return <div className="text-center py-10 text-slate-400">スタッフが見つかりません</div>;

    return (
        <div className="space-y-2">
            {users.map((u) => {
                const isMe = u.id === currentUserId;
                const isOwner = u.role === ROLES.OWNER;
                const canEdit = !isMe && !isOwner;

                return (
                    <div key={u.id} className="bg-white p-4 rounded-xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <Avatar className="h-10 w-10 border shadow-sm">
                                <AvatarFallback className="bg-slate-100 text-slate-600 font-bold">
                                    {u.name[0]}
                                </AvatarFallback>
                            </Avatar>
                            <div>
                                <div className="font-bold text-sm text-slate-800 flex items-center gap-2">
                                    {u.name}
                                    {isMe && <Badge variant="secondary" className="text-[10px] h-5">YOU</Badge>}
                                </div>
                                <div className="text-xs text-slate-400">{u.email}</div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-auto">
                            <Badge
                                variant="outline"
                                className={cn(
                                    "font-bold border px-2 py-1",
                                    u.role === ROLES.OWNER ? 'text-amber-600 bg-amber-50 border-amber-200' : 'text-primary bg-primary/5 border-primary/20'
                                )}
                            >
                                {getRoleLabel(u.role)}
                            </Badge>
                            {canEdit && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 rounded-full"
                                    onClick={() => onEditRole(u)}
                                >
                                    <Settings className="h-4 w-4" />
                                </Button>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}