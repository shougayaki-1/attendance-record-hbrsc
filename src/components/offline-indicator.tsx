"use client";

import { useState, useEffect } from "react";
import { WifiOff } from "lucide-react";

export function OfflineIndicator() {
    const [isOffline, setIsOffline] = useState(false);

    useEffect(() => {
        // 状態変更時のハンドラ
        const handleOnline = () => setIsOffline(false);
        const handleOffline = () => setIsOffline(true);

        // イベントリスナー登録
        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);

        // 初期状態チェック
        setIsOffline(!navigator.onLine);

        // クリーンアップ
        return () => {
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
        };
    }, []);

    if (!isOffline) return null;

    return (
        // モバイルナビ(bottom-16)と被らないように位置調整
        <div className="fixed bottom-20 left-4 right-4 md:bottom-6 md:left-auto md:right-6 z-[100] animate-in slide-in-from-bottom-4 fade-in duration-300">
            <div className="bg-slate-900/90 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-sm font-bold backdrop-blur-md border border-white/10">
                <div className="bg-red-500/20 p-2 rounded-full flex-shrink-0">
                    <WifiOff className="h-4 w-4 text-red-400" />
                </div>
                <div className="flex-1 min-w-0">
                    <p className="leading-none mb-0.5">オフラインモード</p>
                    <p className="text-[10px] text-slate-300 font-normal leading-tight">
                        表示内容は最新でない可能性があります。<br />
                        データの変更はできません。
                    </p>
                </div>
            </div>
        </div>
    );
}