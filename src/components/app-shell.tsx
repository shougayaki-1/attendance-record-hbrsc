"use client";

import type { Team as NextTeam } from "@/app/attendance-next/actions";
import type { ReadResult } from "@/lib/attendance-next/data-port";
import { usePathname } from "next/navigation";
import { SidebarContent } from "./sidebar-content";
import { MobileNav } from "./mobile-nav";
import { MobileCreateFab } from "./mobile-create-fab";
import { RealtimeTracker } from "./realtime-tracker";
import { MobileHeader } from "./mobile-header";
import { GlobalData, UserPermissions, Team } from "@/types/app";

type Props = {
    children: React.ReactNode;
    email: string;
    permissions: UserPermissions;
    unreadCount: number;
    teams: Pick<Team, 'id' | 'name' | 'logo_url'>[];
    globalData: GlobalData;
    nextTeams?: ReadResult<NextTeam[]>;
};

export function AppShell({ children, email, permissions, unreadCount, teams, globalData, nextTeams }: Props) {
    const pathname = usePathname();

    // 全画面表示したいパス（サイドバーなどを隠す）
    const isFullScreenPage = ["/about"].includes(pathname);

    // ログイン済みだが、LPなどを表示する場合はレイアウトを適用しない
    if (isFullScreenPage) {
        return <>{children}</>;
    }

    const manageableTeams = globalData.teams.filter(t => {
        const role = globalData.userRolesMap[t.id];
        return role === 'owner' || role === 'admin' || role === 'manager';
    });

    return (
        <div className="flex min-h-screen w-full bg-[#F8F9FA] overflow-x-hidden">
            {/* サイドバー: md以上で表示 (768px~) ※修正: xl -> md */}
            <aside className="hidden md:block w-80 border-r bg-white fixed inset-y-0 z-30 shadow-sm">
                <SidebarContent
                    email={email}
                    permissions={permissions}
                    unreadCount={unreadCount}
                    teams={teams}
                    nextTeams={nextTeams}
                    globalData={globalData}
                />
            </aside>

            {/* メインエリア: md未満は左余白なし・下余白あり(ナビ用) ※修正: xl -> md */}
            <div className="flex-1 flex flex-col md:pl-80 mb-16 md:mb-0 w-full max-w-full overflow-x-hidden">
                <MobileHeader
                    email={email}
                    permissions={permissions}
                    unreadCount={unreadCount}
                    teams={teams}
                    globalData={globalData}
                />

                <main className="flex-1 max-w-7xl mx-auto w-full">
                    {children}
                </main>
            </div>

            <MobileNav
                nextTeams={nextTeams}
                email={email}
                permissions={permissions}
                unreadCount={unreadCount}
                teams={teams}
                globalData={globalData}
            />

            {permissions.isManager && (
                <MobileCreateFab teams={manageableTeams} />
            )}

            <RealtimeTracker />
        </div>
    );
}