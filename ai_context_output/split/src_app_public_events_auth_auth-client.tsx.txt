"use client";

import { useEffect, useState, useRef } from "react";
import { verifyTokenAndSetCookie } from "@/actions/public-actions";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TOAST } from "@/lib/messages";

export function AuthClient() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const processed = useRef(false);

    useEffect(() => {
        // ReactのStrictMode（2回実行）を防ぐ
        if (processed.current) return;
        processed.current = true;

        const token = searchParams.get("t");
        if (!token) {
            setErrorMsg("トークンが不足しています");
            return;
        }

        const verify = async () => {
            try {
                // ここでServer Actionとして呼び出されるため、Cookieの保存が許可される
                const res = await verifyTokenAndSetCookie(token);

                if (res.success) {
                    router.replace("/public/events/view");
                } else {
                    setErrorMsg(res.error || "認証に失敗しました");
                }
            } catch (e) {
                console.error(e);
                setErrorMsg(TOAST.NETWORK_ERROR);
            }
        };

        verify();
    }, [searchParams, router]);

    if (errorMsg) {
        return <ErrorDisplay message={errorMsg} />;
    }

    // 検証中の画面
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 gap-4 text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-bold">認証中...</p>
        </div>
    );
}

function ErrorDisplay({ message }: { message: string }) {
    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
            <Card className="w-full max-w-md border-0 shadow-lg rounded-2xl">
                <CardHeader className="text-center pb-2">
                    <div className="mx-auto bg-red-100 p-3 rounded-full w-fit mb-3 text-red-600">
                        <AlertCircle className="h-8 w-8" />
                    </div>
                    <CardTitle className="text-xl font-bold text-slate-800">エラー</CardTitle>
                </CardHeader>
                <CardContent className="text-center text-slate-600">
                    <p>{message}</p>
                    <p className="text-xs text-slate-400 mt-4">
                        リンクの有効期限が切れている可能性があります。<br />
                        最新のメールを確認するか、管理者に再送を依頼してください。
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}