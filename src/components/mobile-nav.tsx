"use client";

import Link from "next/link";
import type { Team as NextTeam } from "@/app/attendance-next/actions";
import type { ReadResult } from "@/lib/attendance-next/data-port";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Calendar, Bell, Menu } from "lucide-react";
import {
    Sheet, SheetContent, SheetTrigger,
    SheetHeader, SheetTitle, SheetDescription
} from "@/components/ui/sheet";
import { SidebarContent } from "./sidebar-content";
import { useState } from "react";
import { GlobalData, UserPermissions, Team } from "@/types/app";

type Props = {
    email: string;
    permissions: UserPermissions;
    unreadCount: number;
    teams: Pick<Team, 'id' | 'name' | 'logo_url'>[];
    globalData: GlobalData;
    nextTeams?: ReadResult<NextTeam[]>;
};

export function MobileNav({ email, permissions, unreadCount, teams, globalData, nextTeams }: Props) {
    const pathname = usePathname();
    const [open, setOpen] = useState(false);

    const isActive = (path: string) => pathname === path;

    return (
        <div
            /* md未満で表示 (768px未満) ※修正: xl -> md */
            className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)', height: 'calc(4rem + env(safe-area-inset-bottom))' }}
        >
            <div className="grid grid-cols-4 h-16">
                <Link
                    href="/"
                    className={cn(
                        "flex flex-col items-center justify-center gap-1",
                        isActive("/") ? "text-primary" : "text-slate-400 hover:text-slate-600"
                    )}
                >
                    <LayoutDashboard className="h-6 w-6" />
                    <span className="text-[10px] font-bold">ホーム</span>
                </Link>

                <Link
                    href="/events"
                    className={cn(
                        "flex flex-col items-center justify-center gap-1",
                        isActive("/events") ? "text-primary" : "text-slate-400 hover:text-slate-600"
                    )}
                >
                    <Calendar className="h-6 w-6" />
                    <span className="text-[10px] font-bold">カレンダー</span>
                </Link>

                <Link
                    href="/information"
                    className={cn(
                        "flex flex-col items-center justify-center gap-1 relative",
                        isActive("/information") ? "text-primary" : "text-slate-400 hover:text-slate-600"
                    )}
                >
                    <div className="relative">
                        <Bell className="h-6 w-6" />
                        {unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center border-2 border-white">
                                {unreadCount > 9 ? '9+' : unreadCount}
                            </span>
                        )}
                    </div>
                    <span className="text-[10px] font-bold">お知らせ</span>
                </Link>

                <Sheet open={open} onOpenChange={setOpen}>
                    <SheetTrigger className={cn(
                        "flex flex-col items-center justify-center gap-1",
                        open ? "text-primary" : "text-slate-400 hover:text-slate-600"
                    )}>
                        <Menu className="h-6 w-6" />
                        <span className="text-[10px] font-bold">メニュー</span>
                    </SheetTrigger>
                    <SheetContent side="left" className="p-0 w-80">
                        <SheetHeader className="sr-only">
                            <SheetTitle>ナビゲーションメニュー</SheetTitle>
                            <SheetDescription>サイト内の移動用メニュー</SheetDescription>
                        </SheetHeader>

                        <SidebarContent
                            nextTeams={nextTeams}
                            email={email}
                            permissions={permissions}
                            unreadCount={unreadCount}
                            teams={teams}
                            globalData={globalData}
                            onNavClick={() => setOpen(false)}
                        />
                    </SheetContent>
                </Sheet>
            </div>
        </div>
    );
}