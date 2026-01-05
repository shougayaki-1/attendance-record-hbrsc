import { SidebarContent } from "./sidebar-content";
import { MobileNav } from "./mobile-nav";
import { MobileCreateFab } from "./mobile-create-fab";
import { RealtimeTracker } from "./realtime-tracker";
import { MobileHeader } from "./mobile-header";
import { getLayoutData } from "@/lib/fetchers";

export async function AppLayout({ children }: { children: React.ReactNode }) {
    const data = await getLayoutData();

    if (!data) return <>{children}</>;

    const { user, unreadCount, globalData, permissions } = data;

    const manageableTeams = globalData.teams.filter(t => {
        const role = globalData.userRolesMap[t.id];
        return role === 'owner' || role === 'admin' || role === 'manager';
    });

    return (
        <div className="flex min-h-screen w-full bg-[#F8F9FA] overflow-x-hidden">
            <aside className="hidden md:block w-80 border-r bg-white fixed inset-y-0 z-30 shadow-sm">
                <SidebarContent
                    email={user.email || ""}
                    permissions={permissions}
                    unreadCount={unreadCount}
                    teams={globalData.teams}
                    globalData={globalData}
                />
            </aside>

            <div className="flex-1 flex flex-col md:pl-80 mb-16 md:mb-0 w-full max-w-full overflow-x-hidden">
                <MobileHeader
                    email={user.email || ""}
                    permissions={permissions}
                    unreadCount={unreadCount}
                    teams={globalData.teams}
                    globalData={globalData}
                />

                <main className="flex-1 max-w-7xl mx-auto w-full">
                    {children}
                </main>
            </div>

            <MobileNav
                email={user.email || ""}
                permissions={permissions}
                unreadCount={unreadCount}
                teams={globalData.teams}
                globalData={globalData}
            />

            {permissions.isManager && (
                // ★修正: propsを削減
                <MobileCreateFab teams={manageableTeams} />
            )}

            <RealtimeTracker />
        </div>
    );
}