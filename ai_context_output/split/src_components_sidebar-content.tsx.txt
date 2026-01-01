"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
    LayoutDashboard, Calendar, Bell, Settings,
    LogOut, PlusCircle, Shield, User
} from "lucide-react";
import { signOut } from "@/actions/auth-actions";
import { GlobalCreateEventDialog } from "./global-create-event-dialog";
import { GlobalCreateInfoDialog } from "./global-create-info-dialog";
import { PushNotificationManager } from "./push-notification-manager";

type UserPermissions = {
    isFamily: boolean;
    isManager: boolean;
    isAdmin: boolean;
};

type Team = {
    id: string;
    name: string;
    logo_url?: string | null;
};

type GlobalData = {
    teams: any[];
    eventTemplates: any[];
    locationTemplates: any[];
    descTemplates: any[];
    announcementTemplates: any[];
    userAvatarUrl?: string | null;
    userName?: string | null;
};

type Props = {
    email: string;
    permissions: UserPermissions;
    unreadCount?: number;
    teams?: Team[];
    globalData: GlobalData;
    onNavClick?: () => void;
};

// NavItemコンポーネント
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

export function SidebarContent({ email, permissions, unreadCount = 0, teams = [], globalData, onNavClick }: Props) {
    const pathname = usePathname();
    const isActive = (path: string) => pathname === path || pathname.startsWith(path + "/");

    const manageableTeams = teams.filter((t: any) => {
        const roleMap = (globalData as any).userRolesMap || {};
        const role = roleMap[t.id];
        return role === 'owner' || role === 'admin' || role === 'manager';
    });

    const canCreate = manageableTeams.length > 0;

    return (
        <div className="flex h-full flex-col bg-white">
            {/* ヘッダーの余白を px-8 に拡大 */}
            <div className="flex h-16 items-center px-8 border-b">
                <Link href="/" className="font-display font-bold text-xl tracking-tight text-primary flex items-center gap-2" onClick={onNavClick}>
                    <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white">
                        A
                    </div>
                    <span>Attendance</span>
                </Link>
            </div>

            <ScrollArea className="flex-1 py-6">
                {/* コンテンツエリアの余白を px-8 に拡大 */}
                <div className="px-8 space-y-8">
                    {canCreate && (
                        <div className="space-y-3">
                            <GlobalCreateEventDialog
                                teams={manageableTeams}
                                eventTemplates={globalData.eventTemplates}
                                locationTemplates={globalData.locationTemplates}
                                descTemplates={globalData.descTemplates}
                            />
                            <GlobalCreateInfoDialog
                                teams={manageableTeams}
                                announcementTemplates={globalData.announcementTemplates}
                            />
                        </div>
                    )}

                    <div>
                        <h3 className="mb-2 px-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider font-display">
                            Personal
                        </h3>
                        <div className="space-y-0.5">
                            <NavItem href="/" icon={LayoutDashboard} label="Home" isActive={pathname === "/"} onClick={onNavClick} />
                            <NavItem href="/events" icon={Calendar} label="Calendar" isActive={isActive("/events")} onClick={onNavClick} />
                            <NavItem href="/information" icon={Bell} label="Inbox" badgeCount={unreadCount} isActive={isActive("/information")} onClick={onNavClick} />
                            <NavItem href="/profile" icon={User} label="Account" isActive={isActive("/profile")} onClick={onNavClick} />

                            {permissions.isFamily && (
                                <NavItem href="/family/settings" icon={Settings} label="Family Settings" isActive={isActive("/family/settings")} onClick={onNavClick} />
                            )}
                        </div>
                        <div className="mt-4 px-2">
                            <PushNotificationManager />
                        </div>
                    </div>

                    <div>
                        <h3 className="mb-2 px-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider font-display">
                            My Teams
                        </h3>
                        <div className="space-y-1">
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
                                            <Link href={`/teams/${team.id}/dashboard`} title={team.name}>
                                                <Avatar className="h-8 w-8 border border-white shadow-sm">
                                                    <AvatarImage src={team.logo_url || ""} className="object-cover" />
                                                    <AvatarFallback className={cn("text-[10px] font-bold", isTeamActive ? "bg-primary text-white" : "bg-slate-100 text-slate-500")}>
                                                        {team.name.slice(0, 1)}
                                                    </AvatarFallback>
                                                </Avatar>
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
                                <div className="px-2 text-xs text-slate-400 py-2">チームがありません</div>
                            )}

                            <Button
                                variant="ghost"
                                className="w-full justify-start gap-3 text-slate-500 hover:text-primary mt-2 h-10"
                                asChild
                                onClick={onNavClick}
                            >
                                <Link href="/teams/create">
                                    <div className="w-8 h-8 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center">
                                        <PlusCircle className="h-4 w-4" />
                                    </div>
                                    <span className="text-sm font-medium">Create Team</span>
                                </Link>
                            </Button>
                        </div>
                    </div>
                </div>
            </ScrollArea>

            {/* フッターの余白を調整 */}
            <div className="p-6 border-t bg-slate-50/50">
                <div className="flex items-center gap-3 mb-3 px-2">
                    <Avatar className="h-8 w-8 border border-white shadow-md">
                        <AvatarImage src={globalData.userAvatarUrl || ""} className="object-cover" />
                        <AvatarFallback className="bg-primary text-white text-xs font-bold">
                            {email[0]?.toUpperCase()}
                        </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 overflow-hidden">
                        <p className="truncate text-xs font-bold text-text-main">
                            {globalData.userName || email}
                        </p>
                        <div className="flex items-center gap-1 text-[10px] text-text-sub">
                            <Shield className="h-3 w-3" />
                            {permissions.isAdmin ? "Owner" : permissions.isManager ? "Manager" : "Member"}
                        </div>
                    </div>
                </div>
                <form action={signOut}>
                    <Button variant="outline" size="sm" className="w-full gap-2 text-text-sub hover:text-red-600 hover:bg-red-50 border-slate-200">
                        <LogOut className="h-3 w-3" />
                        Sign out
                    </Button>
                </form>
            </div>
        </div>
    );
}