import { SidebarContent } from "./sidebar-content";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { createClient } from "@/utils/supabase/server";

export async function AppLayout({ children }: { children: React.ReactNode }) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return <>{children}</>;

    // 1. 家族判定
    const { count: familyCount } = await supabase
        .from("family_users")
        .select("*", { count: 'exact', head: true })
        .eq("user_id", user.id);
    const isFamily = (familyCount || 0) > 0;

    // 2. 権限判定
    const { data: adminRoles } = await supabase
        .from("team_admins")
        .select("role, team_id") // team_idも取得
        .eq("user_id", user.id);

    const hasOwnerRole = adminRoles?.some(r => r.role === 'owner') ?? false;
    const hasStaffRole = adminRoles?.some(r => ['coach', 'manager', 'owner'].includes(r.role)) ?? false;

    const permissions = {
        isFamily: isFamily,
        isManager: hasStaffRole,
        isAdmin: hasOwnerRole,
    };

    // --- ★追加: 未読カウントの計算ロジック ---

    // A. 関わっている全チームIDを取得
    const adminTeamIds = adminRoles?.map(r => r.team_id) || [];

    const { data: familyMembers } = await supabase
        .from("members")
        .select("team_id, family_users!inner(user_id)")
        .eq("family_users.user_id", user.id);
    const familyTeamIds = familyMembers?.map(m => m.team_id) || [];

    const allTeamIds = Array.from(new Set([...adminTeamIds, ...familyTeamIds]));

    let unreadCount = 0;

    if (allTeamIds.length > 0) {
        // 直近30日のお知らせを取得
        const { data: recentAnnouncements } = await supabase
            .from("announcements")
            .select("id")
            .in("team_id", allTeamIds)
            .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()); // 30日前まで

        if (recentAnnouncements && recentAnnouncements.length > 0) {
            // 自分の既読データを取得
            const { data: myReads } = await supabase
                .from("announcement_reads")
                .select("announcement_id")
                .eq("user_id", user.id)
                .in("announcement_id", recentAnnouncements.map(a => a.id));

            const readIds = new Set(myReads?.map(r => r.announcement_id));

            // 未読 = 全お知らせ - 既読
            unreadCount = recentAnnouncements.filter(a => !readIds.has(a.id)).length;
        }
    }
    // ----------------------------------------

    return (
        <div className="flex min-h-screen w-full bg-gray-50/50">
            <aside className="hidden md:block w-64 border-r bg-white fixed inset-y-0 z-30">
                <SidebarContent
                    email={user.email || ""}
                    permissions={permissions}
                    unreadCount={unreadCount} // ★渡す
                />
            </aside>

            <div className="flex-1 flex flex-col md:pl-64">
                <header className="md:hidden flex h-14 items-center gap-4 border-b bg-white px-6 sticky top-0 z-40">
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button variant="ghost" size="icon" className="-ml-2">
                                <Menu className="h-6 w-6" />
                                <span className="sr-only">メニューを開く</span>
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="left" className="p-0 w-64">
                            <SidebarContent
                                email={user.email || ""}
                                permissions={permissions}
                                unreadCount={unreadCount} // ★渡す
                            />
                        </SheetContent>
                    </Sheet>
                    <div className="font-bold">Attendance</div>
                </header>

                <main className="flex-1 p-4 md:p-6">
                    {children}
                </main>
            </div>
        </div>
    );
}