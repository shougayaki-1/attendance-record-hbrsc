"use client";

import { TeamUser } from "./types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Settings, Copy } from "lucide-react";
import { getRoleLabel } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { MemberDetailModal } from "@/components/member-detail-modal";
import { useParams } from "next/navigation";
import { toast } from "sonner";

type Props = {
    users: TeamUser[];
    currentUserId: string;
    onEditRole: (user: TeamUser) => void;
};

export function TeamUserList({ users, currentUserId, onEditRole }: Props) {
    const params = useParams();
    const teamId = params?.id as string;

    if (users.length === 0) return <div className="text-center py-10 text-slate-400">スタッフが見つかりません</div>;

    const copyCode = (code: string) => {
        navigator.clipboard.writeText(code);
        toast.success("連携コードをコピーしました");
    };

    return (
        <div className="space-y-2">
            {users.map((u) => {
                const isMe = u.id === currentUserId;
                const isOwner = u.role === ROLES.OWNER;
                const canEdit = !isMe && !isOwner && !u.is_pending;

                return (
                    <div key={u.id} className="bg-white p-4 rounded-xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            {u.is_pending ? (
                                <Avatar className="h-10 w-10 border border-dashed border-slate-300 opacity-70">
                                    {/* 修正: 安全なアクセス */}
                                    <AvatarFallback className="bg-slate-50 text-slate-400 font-bold">{u.name?.[0] ?? "?"}</AvatarFallback>
                                </Avatar>
                            ) : (
                                <MemberDetailModal teamId={teamId} targetId={u.id} type="user">
                                    <div className="cursor-pointer hover:opacity-80">
                                        <OptimizedAvatar
                                            src={null} // TeamUser型にはavatar_urlがないためnull
                                            /* 修正: 安全なアクセス */
                                            fallback={u.name?.[0] ?? "?"}
                                            className="h-10 w-10 border shadow-sm"
                                        />
                                    </div>
                                </MemberDetailModal>
                            )}

                            <div>
                                <div className="flex items-center gap-2">
                                    <span className={cn("font-bold text-sm", u.is_pending ? "text-slate-500" : "text-slate-800")}>
                                        {u.name}
                                    </span>
                                    {isMe && <Badge variant="secondary" className="text-[10px] h-5">YOU</Badge>}
                                    {u.is_pending && <Badge variant="outline" className="text-[10px] h-5 bg-yellow-50 text-yellow-700 border-yellow-200">未連携</Badge>}
                                </div>
                                <div className="text-xs text-slate-400">
                                    {u.email || (u.is_pending && u.claim_code ? (
                                        <span className="flex items-center gap-1 font-mono text-slate-500">
                                            コード: {u.claim_code}
                                            <Copy
                                                size={12}
                                                className="cursor-pointer hover:text-primary"
                                                onClick={() => copyCode(u.claim_code!)}
                                            />
                                        </span>
                                    ) : "")}
                                </div>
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