"use client";

import { GlobalData, UserPermissions, Team } from "@/types/app";

type Props = {
    email: string;
    permissions: UserPermissions;
    unreadCount: number;
    teams: Pick<Team, 'id' | 'name' | 'logo_url'>[];
    globalData: GlobalData;
};

export function MobileHeader({ email, permissions, unreadCount, teams, globalData }: Props) {
    return (
        <header className="md:hidden flex h-14 items-center justify-center border-b bg-white sticky top-0 z-40">
            <div className="font-bold font-display text-primary text-lg">Attendance</div>
        </header>
    );
}