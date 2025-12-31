"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { SidebarContent } from "./sidebar-content";

// AppLayoutから渡されるProps
type Props = {
    email: string;
    permissions: any;
    unreadCount: number;
    teams: any[];
    globalData: any;
};

export function MobileHeader({ email, permissions, unreadCount, teams, globalData }: Props) {
    const [open, setOpen] = useState(false);

    return (
        <header className="md:hidden flex h-14 items-center justify-center border-b bg-white sticky top-0 z-40">
            {/* 左上のメニューボタン (必要であれば有効化、今回はロゴ中心配置のため非表示または配置変更) */}
            {/* 現状のデザインではMobileNavがあるので、ヘッダーにはロゴのみを表示するスタイルを採用します */}
            <div className="font-bold font-display text-primary text-lg">Attendance</div>
        </header>
    );
}