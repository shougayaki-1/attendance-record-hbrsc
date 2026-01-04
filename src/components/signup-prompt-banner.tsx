"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { X, Users, ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useParams } from "next/navigation"; // ★追加

export function SignupPromptBanner() {
    const [isVisible, setIsVisible] = useState(false);
    const [isMounted, setIsMounted] = useState(false);
    const supabase = createClient();
    const params = useParams(); // ★追加
    const token = params?.token as string; // ★追加

    useEffect(() => {
        setIsMounted(true);
        const checkLogin = async () => {
            const isDismissed = localStorage.getItem("signup-prompt-dismissed");
            if (isDismissed) return;

            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                setTimeout(() => setIsVisible(true), 1500);
            }
        };
        checkLogin();
    }, [supabase]);

    const handleDismiss = () => {
        setIsVisible(false);
        localStorage.setItem("signup-prompt-dismissed", "true");
    };

    if (!isMounted) return null;

    // ★追加: ログイン後のリダイレクト先URLを生成
    // tokenがある場合は連携ページへ、なければ通常のログイン
    const loginUrl = token
        ? `/login?next=${encodeURIComponent(`/onboarding/link-from-public?token=${token}`)}`
        : "/login";

    return (
        <div
            className={cn(
                "fixed bottom-4 left-4 right-4 z-50 transition-all duration-500 transform",
                isVisible ? "translate-y-0 opacity-100" : "translate-y-20 opacity-0 pointer-events-none"
            )}
        >
            <div className="bg-white border border-blue-100 shadow-xl rounded-2xl p-4 md:p-5 flex flex-col md:flex-row items-start md:items-center gap-4 relative max-w-4xl mx-auto">
                <button
                    onClick={handleDismiss}
                    className="absolute top-2 right-2 text-slate-300 hover:text-slate-500 p-1"
                >
                    <X className="h-5 w-5" />
                </button>

                <div className="bg-blue-50 p-3 rounded-full shrink-0 hidden md:block">
                    <Users className="h-6 w-6 text-blue-600" />
                </div>

                <div className="flex-1 pr-6">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                        <Users className="h-4 w-4 text-blue-600 md:hidden" />
                        家族と予定を共有しませんか？
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        アカウントを作成すると、自動的に子供と連携され、<br className="hidden sm:block" />
                        リアルタイムで出欠状況を共有・管理できます。
                    </p>
                </div>

                <div className="w-full md:w-auto shrink-0">
                    <Button asChild className="w-full rounded-xl font-bold bg-blue-600 hover:bg-blue-700 shadow-md h-10 text-sm">
                        <Link href={loginUrl}> {/* ★変更: 生成したURLを使用 */}
                            アカウント作成・ログイン
                            <ArrowRight className="ml-1 h-4 w-4" />
                        </Link>
                    </Button>
                </div>
            </div>
        </div>
    );
}