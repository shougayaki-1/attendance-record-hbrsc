"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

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
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center">
            <div className="bg-white p-8 md:p-12 rounded-[2.5rem] shadow-soft max-w-md w-full flex flex-col items-center border border-slate-100">
                <div className="bg-red-50 p-6 rounded-full mb-6 text-red-500 shadow-inner">
                    <AlertTriangle className="h-12 w-12" />
                </div>

                <h2 className="text-2xl font-extrabold text-slate-800 mb-3">
                    Oops! Error Occurred
                </h2>

                <p className="text-slate-500 text-sm mb-10 leading-relaxed font-medium">
                    予期せぬ問題が発生しました。<br />
                    一時的な通信エラーの可能性があります。
                </p>

                <div className="w-full space-y-3">
                    <Button
                        onClick={() => reset()}
                        className="w-full h-14 rounded-2xl bg-primary hover:bg-primary/90 font-bold text-base shadow-lg transition-transform active:scale-[0.98]"
                    >
                        <RefreshCw className="mr-2 h-5 w-5" />
                        再読み込みする
                    </Button>

                    <Button
                        variant="ghost"
                        onClick={() => window.location.href = "/"}
                        className="w-full h-14 rounded-2xl text-slate-500 hover:text-slate-700 hover:bg-slate-50 font-bold"
                    >
                        <Home className="mr-2 h-5 w-5" />
                        ホームに戻る
                    </Button>
                </div>
            </div>

            <p className="mt-8 text-[10px] text-slate-300 font-mono">
                Error Digest: {error.digest || "Unknown"}
            </p>
        </div>
    );
}