"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FA] p-4 text-center">
            <div className="bg-white p-8 rounded-3xl shadow-soft max-w-md w-full flex flex-col items-center">
                <div className="bg-red-50 p-6 rounded-full mb-6">
                    <AlertTriangle className="h-12 w-12 text-red-500" />
                </div>

                <h2 className="text-xl font-bold text-slate-800 mb-2">
                    エラーが発生しました
                </h2>

                <p className="text-slate-500 text-sm mb-8 leading-relaxed">
                    予期せぬ問題が発生しました。<br />
                    しばらく待ってから再度お試しください。
                </p>

                <div className="w-full space-y-3">
                    <Button
                        onClick={() => reset()}
                        className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold text-base shadow-md"
                    >
                        <RefreshCw className="mr-2 h-5 w-5" />
                        再読み込み
                    </Button>

                    <Button
                        variant="ghost"
                        onClick={() => window.location.href = "/"}
                        className="w-full h-12 rounded-xl text-slate-500 hover:text-slate-700"
                    >
                        ホームに戻る
                    </Button>
                </div>
            </div>
        </div>
    );
}