import { getLayoutData } from "@/lib/fetchers";
import { readTeamSummaries } from "@/app/attendance-next/actions";
import { AppShell } from "./app-shell";

export async function AppLayout({ children }: { children: React.ReactNode }) {
    const data = await getLayoutData();

    // 未ログイン時はそのまま表示 (LandingPageやLogin画面)
    if (!data) return <>{children}</>;

    const { user, unreadCount, globalData, permissions } = data;

    // ログイン済み時は AppShell で制御 (パスによってサイドバーを出し分ける)
    const nextTeams = await readTeamSummaries();
    return (
        <AppShell
            email={user.email || ""}
            permissions={permissions}
            unreadCount={unreadCount}
            teams={globalData.teams}
            nextTeams={nextTeams}
            globalData={globalData}
        >
            {children}
        </AppShell>
    );
}