"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { UserPlus, Smile, ArrowRight } from "lucide-react";

// スタートアップダイアログの内容コンポーネント
function StartDialogContent() {
    return (
        <DialogContent className="sm:max-w-md p-6 rounded-2xl">
            <DialogHeader className="mb-4">
                <DialogTitle className="text-center text-xl font-bold text-slate-800">
                    どちらで始めますか？
                </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4">
                {/* 管理者向けリンク: ログイン後、チーム作成モードへ */}
                <Link
                    href="/login?next=/onboarding%3Fmode%3Dcreate"
                    className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 transition-all group"
                >
                    <div className="p-3 bg-blue-100 text-blue-600 rounded-full group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                        <UserPlus className="h-6 w-6" />
                    </div>
                    <div>
                        <div className="font-bold text-slate-800 text-lg group-hover:text-blue-700">チーム管理者</div>
                        <div className="text-xs text-slate-500">新しくチームを作成・運営する</div>
                    </div>
                    <ArrowRight className="ml-auto text-slate-300 group-hover:text-blue-500" />
                </Link>

                {/* 保護者向けリンク: ログイン後、参加モードへ */}
                <Link
                    href="/login?next=/onboarding%3Fmode%3Djoin"
                    className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-green-500 hover:bg-green-50 transition-all group"
                >
                    <div className="p-3 bg-green-100 text-green-600 rounded-full group-hover:bg-green-600 group-hover:text-white transition-colors shrink-0">
                        <Smile className="h-6 w-6" />
                    </div>
                    <div>
                        <div className="font-bold text-slate-800 text-lg group-hover:text-green-700">保護者・メンバー</div>
                        <div className="text-xs text-slate-500">招待コードを入力して参加する</div>
                    </div>
                    <ArrowRight className="ml-auto text-slate-300 group-hover:text-green-500" />
                </Link>
            </div>
        </DialogContent>
    );
}

export function LandingStartDialog({ children }: { children: ReactNode }) {
    return <Dialog><DialogTrigger asChild>{children}</DialogTrigger><StartDialogContent /></Dialog>;
}
