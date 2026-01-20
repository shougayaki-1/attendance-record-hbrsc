"use client";

import { GlobalData, UserPermissions, Team } from "@/types/app";
import { RefreshCw, ChevronLeft } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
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

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function MobileHeader({ email: _email, permissions: _permissions, unreadCount: _unreadCount, teams: _teams, globalData: _globalData }: Props) {
    const router = useRouter();
    const pathname = usePathname();
    const [isRefreshing, setIsRefreshing] = useState(false);

    // トップページ以外は戻るボタンを表示
    const canGoBack = pathname !== "/" && pathname !== "/events" && pathname !== "/information";

    const handleRefresh = () => {
        setIsRefreshing(true);
        router.refresh();
        setTimeout(() => setIsRefreshing(false), 1000);
    };

    const handleBack = () => {
        router.back();
    };

    return (
        /* md未満で表示 (768px未満) */
        <header className="md:hidden flex h-14 items-center justify-between px-3 border-b bg-white sticky top-0 z-40">
            <div className="flex items-center gap-2">
                {canGoBack ? (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleBack}
                        className="text-slate-500 -ml-2 hover:bg-slate-50 gap-1 pl-1 pr-3"
                    >
                        <ChevronLeft className="h-5 w-5" />
                        <span className="text-xs font-bold">戻る</span>
                    </Button>
                ) : (
                    <div className="w-8" />
                )}
            </div>

            <div className="font-bold font-display text-primary text-lg absolute left-1/2 transform -translate-x-1/2">
                Attendance
            </div>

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