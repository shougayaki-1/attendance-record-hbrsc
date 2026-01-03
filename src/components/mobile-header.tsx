"use client";

import { GlobalData, UserPermissions, Team } from "@/types/app";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
    email: string;
    permissions: UserPermissions;
    unreadCount: number;
    teams: Pick<Team, 'id' | 'name' | 'logo_url'>[];
    globalData: GlobalData;
};

export function MobileHeader({ email, permissions, unreadCount, teams, globalData }: Props) {
    const router = useRouter();
    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = () => {
        setIsRefreshing(true);
        router.refresh();
        setTimeout(() => setIsRefreshing(false), 1000); // 視覚的なフィードバックのため少し待つ
    };

    return (
        <header className="md:hidden flex h-14 items-center justify-between px-4 border-b bg-white sticky top-0 z-40">
            {/* 左側ダミー（バランス用） */}
            <div className="w-8" />

            <div className="font-bold font-display text-primary text-lg">Attendance</div>

            {/* 右側更新ボタン */}
            <Button
                variant="ghost"
                size="icon"
                onClick={handleRefresh}
                className="w-8 h-8 rounded-full text-slate-400 hover:text-primary hover:bg-slate-50"
            >
                <RefreshCw className={cn("h-5 w-5", isRefreshing && "animate-spin")} />
            </Button>
        </header>
    );
}