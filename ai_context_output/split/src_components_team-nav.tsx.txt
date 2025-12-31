"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Calendar, Users, BarChart3, Settings } from "lucide-react";

type Props = {
    teamId: string;
    isManager: boolean; // 管理者かどうかで表示項目を変える
};

export function TeamNav({ teamId, isManager }: Props) {
    const pathname = usePathname();

    // リンク定義
    const links = [
        {
            href: `/teams/${teamId}/dashboard`,
            label: "ホーム",
            icon: LayoutDashboard,
            show: true,
        },
        {
            href: `/teams/${teamId}/schedule`,
            label: "予定",
            icon: Calendar,
            show: true,
        },
        {
            href: `/teams/${teamId}/members`,
            label: "メンバー",
            icon: Users,
            show: isManager, // 管理者のみ
        },
        {
            href: `/teams/${teamId}/stats`,
            label: "分析",
            icon: BarChart3,
            show: isManager,
        },
        {
            href: `/teams/${teamId}/settings`,
            label: "設定",
            icon: Settings,
            show: isManager,
        },
    ];

    return (
        <nav className="flex items-center space-x-1 border-b overflow-x-auto no-scrollbar">
            {links.filter(l => l.show).map((link) => {
                const Icon = link.icon;
                // 部分一致ではなく完全一致またはディレクトリ一致で判定
                const isActive = pathname === link.href || pathname.startsWith(link.href + "/");

                return (
                    <Link
                        key={link.href}
                        href={link.href}
                        className={cn(
                            "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                            isActive
                                ? "border-primary text-primary bg-primary/5"
                                : "border-transparent text-text-sub hover:text-text-main hover:bg-slate-50"
                        )}
                    >
                        <Icon className="h-4 w-4" />
                        {link.label}
                    </Link>
                );
            })}
        </nav>
    );
}