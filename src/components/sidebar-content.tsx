"use client";

import { useState } from "react";
import Link from "next/link";
import type { Team as NextTeam } from "@/app/attendance-next/actions";
import type { ReadResult } from "@/lib/attendance-next/data-port";
import { createTeamReturnPath } from "@/lib/attendance-next/creation-route";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { OptimizedAvatar } from "@/components/optimized-avatar";
import {
    LayoutDashboard, Calendar, Bell, Settings,
    LogOut, PlusCircle, Shield, ChevronDown, ChevronRight
} from "lucide-react";
import { signOut } from "@/actions/auth-actions";
import { GlobalCreateEventDialog } from "./global-create-event-dialog";
import { GlobalCreateInfoDialog } from "./global-create-info-dialog";
import { PushNotificationManager } from "./push-notification-manager";
import { GlobalData, UserPermissions, Team } from "@/types/app";

type Props = {
    email: string;
    permissions: UserPermissions;
    unreadCount?: number;
    teams?: Pick<Team, 'id' | 'name' | 'logo_url'>[];
    globalData: GlobalData;
    nextTeams?: ReadResult<NextTeam[]>;
    onNavClick?: () => void;
};

// NavItemコンポーネント
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const NavItem = ({ href, icon: Icon, label, badgeCount, isActive, onClick }: { href: string; icon: any; label: string; badgeCount?: number; isActive: boolean; onClick?: () => void }) => {
    return (
        <Button
            variant="ghost"
            className={cn(
                "w-full justify-start gap-3 mb-1 font-medium h-10 rounded-lg transition-all",
                isActive
                    ? "bg-primary-light text-primary hover:bg-primary-light"
                    : "text-text-main hover:bg-slate-50"
            )}
            asChild
            onClick={onClick}
        >
            <Link href={href}>
                <Icon className={cn("h-5 w-5", isActive ? "text-primary" : "text-slate-400")} />
                <span className="flex-1">{label}</span>
                {badgeCount !== undefined && badgeCount > 0 && (
                    <Badge variant="destructive" className="h-5 px-1.5 text-[10px] rounded-full">
                        {badgeCount > 99 ? '99+' : badgeCount}
                    </Badge>
                )}
            </Link>
        </Button>
    );
};

export function SidebarContent({ email, permissions, unreadCount = 0, teams = [], globalData, nextTeams, onNavClick }: Props) {
    const pathname = usePathname();
    const router = useRouter();
    const [isMenuOpen, setIsMenuOpen] = useState(true);
    const [isTeamsOpen, setIsTeamsOpen] = useState(true);

    const isActive = (path: string) => pathname === path || pathname.startsWith(path + "/");

    const manageableTeams = globalData.teams.filter((t) => {
        const role = globalData.userRolesMap[t.id];
        return role === 'owner' || role === 'admin' || role === 'manager';
    });

    const canCreate = manageableTeams.length > 0;

    // ロール表示ラベルの決定 (最強権限を表示)
    let roleLabel = "Member";
    if (permissions.isOwner) roleLabel = "Owner";
    else if (permissions.isAdmin) roleLabel = "Admin";
    else if (permissions.isManager) roleLabel = "Manager";
    else if (permissions.isCoach) roleLabel = "Coach";

    return (
        <div className="flex h-full flex-col bg-white overflow-hidden">
            <div className="flex-none h-16 flex items-center px-8 border-b bg-white z-10">
                <Link href="/" className="font-display font-bold text-xl tracking-tight text-primary flex items-center gap-2" onClick={onNavClick}>
                    <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white">
                        A
                    </div>
                    <span>Attendance</span>
                </Link>
            </div>

            <div className="flex-1 overflow-y-auto">
                <div className="px-6 py-6 space-y-6">

                    {canCreate && (
                        <div className="space-y-3 pb-2">
                            <GlobalCreateEventDialog teams={manageableTeams} />
                            <GlobalCreateInfoDialog teams={manageableTeams} />
                        </div>
                    )}

                    <div>
                        <button
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                            className="w-full flex items-center justify-between mb-2 px-2 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider font-display hover:text-slate-600 transition-colors"
                        >
                            <span>メニュー</span>
                            {isMenuOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                        </button>

                        {isMenuOpen && (
                            <div className="space-y-0.5 animate-in slide-in-from-top-1 duration-200">
                                <NavItem href="/" icon={LayoutDashboard} label="ホーム" isActive={pathname === "/"} onClick={onNavClick} />
                                <NavItem href="/events" icon={Calendar} label="カレンダー" isActive={isActive("/events")} onClick={onNavClick} />
                                <NavItem href="/information" icon={Bell} label="お知らせ" badgeCount={unreadCount} isActive={isActive("/information")} onClick={onNavClick} />
                                <NavItem href="/settings" icon={Settings} label="設定" isActive={isActive("/settings")} onClick={onNavClick} />

                                <div className="pt-2 px-1">
                                    <PushNotificationManager hideIfSubscribed={true} />
                                </div>
                            </div>
                        )}
                    </div>

                    <div>
                        <button
                            onClick={() => setIsTeamsOpen(!isTeamsOpen)}
                            className="w-full flex items-center justify-between mb-2 px-2 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider font-display hover:text-slate-600 transition-colors border-t border-slate-100/50 pt-4"
                        >
                            <span>参加チーム</span>
                            {isTeamsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                        </button>

                        {isTeamsOpen && (
                            <div className="space-y-1 animate-in slide-in-from-top-1 duration-200">
                                {nextTeams?.state==="ready" ? <>
                                    {nextTeams.value.map(team=><Button key={team.id} variant="ghost" asChild className="w-full justify-start h-11" onClick={onNavClick}>
                                        <Link href={"/attendance-next?teamId="+encodeURIComponent(team.id)} className="min-w-0 truncate" title={team.name}>{team.name}</Link>
                                    </Button>)}
                                    {nextTeams.value.length===0 && teams.length===0 && <p className="px-2 py-2 text-sm text-slate-500">チームがありません</p>}
                                    {teams.length>0 && nextTeams.value.length>0 && <p className="px-2 text-xs text-slate-500">以前のチーム</p>}
                                </> : nextTeams && <p role="status" className="px-2 text-sm text-slate-500">新しいチーム一覧を確認できません。</p>}

                                {teams.length > 0 ? (
                                    teams.map((team) => {
                                        const isTeamActive = pathname.startsWith(`/teams/${team.id}`);
                                        return (
                                            <Button
                                                key={team.id}
                                                variant="ghost"
                                                className={cn(
                                                    "w-full justify-start gap-3 h-auto py-2 rounded-xl transition-all",
                                                    isTeamActive ? "bg-primary-light border border-blue-100" : "hover:bg-slate-50 border border-transparent"
                                                )}
                                                asChild
                                                onClick={onNavClick}
                                            >
                                                <Link href={`/teams/${team.id}/dashboard`} title={team.name} className="flex items-center w-full">
                                                    <OptimizedAvatar
                                                        src={team.logo_url}
                                                        fallback={team.name.slice(0, 1)}
                                                        className={cn(
                                                            "!w-8 !h-8 mr-3 border border-white shadow-sm flex-shrink-0",
                                                            isTeamActive && "ring-2 ring-primary/20"
                                                        )}
                                                        size={64}
                                                    />
                                                    <div className="flex-1 overflow-hidden text-left">
                                                        <div className={cn("truncate font-bold text-sm", isTeamActive ? "text-primary" : "text-text-main")}>
                                                            {team.name}
                                                        </div>
                                                    </div>
                                                </Link>
                                            </Button>
                                        );
                                    })
                                ) : (
                                    nextTeams ? null : <div className="px-2 text-xs text-slate-400 py-2">チームがありません</div>
                                )}

                                <Button
                                    variant="ghost"
                                    className="w-full justify-start gap-3 text-slate-500 hover:text-primary mt-2 h-10"
                                    asChild
                                    onClick={onNavClick}
                                >
                                    <Link href="/teams/create" onClick={event=>{
                                        if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
                                        event.preventDefault();
                                        const returnTo=createTeamReturnPath(pathname+window.location.search);
                                        router.push("/teams/create"+(returnTo?"?returnTo="+encodeURIComponent(returnTo):""));
                                        onNavClick?.();
                                    }}>
                                        <div className="w-8 h-8 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center flex-shrink-0">
                                            <PlusCircle className="h-4 w-4" />
                                        </div>
                                        <span className="text-sm font-medium">チームを作成</span>
                                    </Link>
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="h-6" />
                </div>
            </div>

            <div className="flex-none p-6 border-t bg-slate-50/50 z-10">
                <div className="flex items-center gap-3 mb-3 px-2">
                    <OptimizedAvatar
                        src={globalData.userAvatarUrl}
                        fallback={email?.[0]?.toUpperCase() ?? "U"}
                        className="!w-8 !h-8 border border-white shadow-md flex-shrink-0"
                        size={64}
                    />

                    <div className="flex-1 overflow-hidden">
                        <p className="truncate text-xs font-bold text-text-main">
                            {globalData.userName || email}
                        </p>
                        <div className="flex items-center gap-1 text-[10px] text-text-sub">
                            <Shield className="h-3 w-3" />
                            {roleLabel}
                        </div>
                    </div>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2 text-text-sub hover:text-red-600 hover:bg-red-50 border-slate-200"
                    onClick={() => signOut()}
                >
                    <LogOut className="h-3 w-3" />
                    ログアウト
                </Button>
            </div>
        </div>
    );
}