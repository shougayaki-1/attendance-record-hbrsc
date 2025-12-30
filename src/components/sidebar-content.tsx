"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
    LayoutDashboard,
    Calendar,
    Bell,
    PlusCircle,
    Users,
    FileText,
    LogOut,
    ShieldPlus,
    Settings // ★追加
} from "lucide-react";
import { signOut } from "@/app/login/actions";

type UserPermissions = {
    isFamily: boolean;
    isManager: boolean;
    isAdmin: boolean;
};

type Props = {
    email: string;
    permissions: UserPermissions;
    unreadCount?: number;
};

export function SidebarContent({ email, permissions, unreadCount = 0 }: Props) {
    const pathname = usePathname();
    const isActive = (path: string) => pathname === path;

    const SectionHeader = ({ children }: { children: React.ReactNode }) => (
        <h3 className="mb-2 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {children}
        </h3>
    );

    const NavItem = ({ href, icon: Icon, label, badgeCount }: { href: string; icon: any; label: string; badgeCount?: number }) => (
        <Button
            variant={isActive(href) ? "secondary" : "ghost"}
            className={cn(
                "w-full justify-start gap-3 mb-1 font-normal relative",
                isActive(href) && "bg-slate-100 text-slate-900 font-medium"
            )}
            asChild
        >
            <Link href={href}>
                <Icon className="h-4 w-4 text-slate-500" />
                <span className="flex-1">{label}</span>
                {badgeCount && badgeCount > 0 ? (
                    <Badge variant="destructive" className="h-5 px-2 text-[10px] rounded-full">
                        {badgeCount > 99 ? '99+' : badgeCount}
                    </Badge>
                ) : null}
            </Link>
        </Button>
    );

    return (
        <div className="flex h-full flex-col bg-white border-r">
            <div className="flex h-14 items-center px-6 border-b">
                <Link href="/" className="font-bold text-xl tracking-tight text-slate-900">
                    Attendance
                </Link>
            </div>

            <ScrollArea className="flex-1 py-6">
                <div className="px-3">

                    {/* Family Section */}
                    <div className="mb-6">
                        <SectionHeader>Family</SectionHeader>
                        <NavItem href="/" icon={LayoutDashboard} label="Overview" />
                        <NavItem href="/events" icon={Calendar} label="All Events" />
                        <NavItem href="/information" icon={Bell} label="All Information" badgeCount={unreadCount} />

                        {/* ★追加: 家族設定メニュー (家族作成済みの場合のみ表示) */}
                        {permissions.isFamily && (
                            <NavItem href="/family/settings" icon={Settings} label="Family Settings" />
                        )}
                    </div>

                    {/* Manager Section */}
                    {permissions.isManager && (
                        <div className="mb-6">
                            <Separator className="mb-4" />
                            <SectionHeader>Manager</SectionHeader>
                            <NavItem href="/manager/events/new" icon={PlusCircle} label="Create Event" />
                            <NavItem href="/manager/info/new" icon={FileText} label="Create Information" />
                        </div>
                    )}

                    {/* Admin Section */}
                    {permissions.isAdmin && (
                        <div className="mb-6">
                            <Separator className="mb-4" />
                            <SectionHeader>Admin</SectionHeader>
                            <NavItem href="/admin/members" icon={Users} label="Manage Members" />
                            <NavItem href="/admin/templates" icon={ShieldPlus} label="Manage Templates" />
                        </div>
                    )}

                </div>
            </ScrollArea>

            <div className="border-t p-4 space-y-2">
                <Button
                    variant="outline"
                    className="w-full justify-start gap-2 text-slate-600"
                    asChild
                >
                    <Link href="/teams/create">
                        <PlusCircle className="h-4 w-4" />
                        Create Team
                    </Link>
                </Button>

                <form action={signOut}>
                    <Button variant="ghost" className="w-full justify-start gap-2 text-slate-400 hover:text-red-600">
                        <LogOut className="h-4 w-4" />
                        Log out
                    </Button>
                </form>
                <div className="text-[10px] text-center text-slate-300 pt-2 truncate">
                    {email}
                </div>
            </div>
        </div>
    );
}