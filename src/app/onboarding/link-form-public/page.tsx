"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { linkMembersByAttendanceToken } from "@/actions/public-actions";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function LinkFromPublicPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get("token");
    const [status, setStatus] = useState("processing");

    useEffect(() => {
        const process = async () => {
            if (!token) {
                router.push("/");
                return;
            }

            try {
                // 連携処理を実行
                const res = await linkMembersByAttendanceToken(token);

                if (res.error) {
                    toast.error(res.error);
                    setStatus("error");
                    // エラーでも少し待ってホームへ
                    setTimeout(() => router.push("/"), 4000);
                } else {
                    if (res.count && res.count > 0) {
                        toast.success(`${res.count}名のメンバーと連携しました！`);
                    } else {
                        // 既に連携済み等の場合
                        toast.info("ログインしました");
                    }
                    setStatus("success");
                    router.push("/");
                    router.refresh();
                }
            } catch (e) {
                toast.error("予期せぬエラーが発生しました");
                setStatus("error");
                setTimeout(() => router.push("/"), 3000);
            }
        };

        process();
    }, [token, router]);

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
            <div className="bg-white p-8 rounded-3xl shadow-sm max-w-sm w-full text-center space-y-6 border border-slate-100">
                {status === "processing" && (
                    <>
                        <div className="bg-blue-50 p-4 rounded-full w-fit mx-auto">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        </div>
                        <div className="space-y-2">
                            <h2 className="font-bold text-xl text-slate-800">アカウント連携中...</h2>
                            <p className="text-sm text-slate-500">
                                あなたのメールアドレスに紐づく<br />子供のデータを検索しています。
                            </p>
                        </div>
                    </>
                )}
                {status === "success" && (
                    <>
                        <div className="bg-green-50 p-4 rounded-full w-fit mx-auto">
                            <div className="h-8 w-8 text-green-600 text-2xl font-bold flex items-center justify-center">✓</div>
                        </div>
                        <div className="space-y-2">
                            <h2 className="font-bold text-xl text-slate-800">連携完了</h2>
                            <p className="text-sm text-slate-500">ホームへ移動します...</p>
                        </div>
                    </>
                )}
                {status === "error" && (
                    <>
                        <div className="bg-red-50 p-4 rounded-full w-fit mx-auto">
                            <div className="h-8 w-8 text-red-600 text-2xl font-bold flex items-center justify-center">!</div>
                        </div>
                        <div className="space-y-2">
                            <h2 className="font-bold text-xl text-slate-800">エラー</h2>
                            <p className="text-sm text-slate-500">連携に失敗しました。<br />ホームへ移動します。</p>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}