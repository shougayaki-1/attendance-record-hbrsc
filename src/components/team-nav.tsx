"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Calendar, Users, BarChart3, Settings } from "lucide-react";

type Props = {
    teamId: string;
    isManager: boolean;
};

export function TeamNav({ teamId, isManager }: Props) {
    const pathname = usePathname();

    const links = [
        { href: `/teams/${teamId}/dashboard`, label: "ホーム", icon: LayoutDashboard, show: true },
        { href: `/teams/${teamId}/schedule`, label: "予定", icon: Calendar, show: true },
        { href: `/teams/${teamId}/members`, label: "メンバー", icon: Users, show: isManager },
        { href: `/teams/${teamId}/stats`, label: "分析", icon: BarChart3, show: isManager },
        { href: `/teams/${teamId}/settings`, label: "設定", icon: Settings, show: isManager },
    ];

    return (
        <div className="w-full bg-white overflow-hidden border-t border-slate-50">
            <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full px-4 md:px-8">
                {links.filter(l => l.show).map((link) => {
                    const Icon = link.icon;
                    const isActive = pathname === link.href || pathname.startsWith(link.href + "/");

                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                                "flex items-center gap-2 px-3 py-3 text-sm font-bold border-b-2 transition-all whitespace-nowrap flex-shrink-0",
                                isActive
                                    ? "border-primary text-primary"
                                    : "border-transparent text-slate-400 hover:text-slate-600"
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