"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Calendar, Users, BarChart3, Settings } from "lucide-react";
import { Role, hasRole } from "@/lib/permissions";

type Props = {
    teamId: string;
    role: Role;
};

export function TeamNav({ teamId, role }: Props) {
    const pathname = usePathname();

    const links = [
        {
            href: `/teams/${teamId}/dashboard`,
            label: "ホーム",
            icon: LayoutDashboard,
            show: true
        },
        {
            href: `/teams/${teamId}/schedule`,
            label: "予定",
            icon: Calendar,
            show: true
        },
        {
            href: `/teams/${teamId}/members`,
            label: "メンバー",
            icon: Users,
            show: hasRole(role, 'admin')
        },
        {
            href: `/teams/${teamId}/stats`,
            label: "分析",
            icon: BarChart3,
            show: hasRole(role, 'manager')
        },
        {
            href: `/teams/${teamId}/settings`,
            label: "設定",
            icon: Settings,
            show: hasRole(role, 'admin')
        },
    ];

    return (
        // ★修正: ネガティブマージンを削除し、w-fullで自然に配置
        <div className="w-full border-t border-slate-100 bg-slate-50/50">
            {/* ★修正: コンテンツの開始位置を合わせるために px-4 を追加 */}
            <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full px-4 md:px-8">
                {links.filter(l => l.show).map((link) => {
                    const Icon = link.icon;
                    const isActive = pathname === link.href || pathname.startsWith(link.href + "/");

                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                                "flex items-center gap-2 px-3 py-3 md:px-4 md:py-4 text-xs md:text-sm font-bold border-b-2 transition-all whitespace-nowrap flex-shrink-0",
                                isActive
                                    ? "border-primary text-primary bg-white"
                                    : "border-transparent text-slate-400 hover:text-slate-600 hover:bg-white/50"
                            )}
                        >
                            <Icon className="h-4 w-4" />
                            {link.label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
} 