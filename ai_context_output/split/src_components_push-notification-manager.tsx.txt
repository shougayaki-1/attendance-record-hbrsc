"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Bell, Loader2, BellOff, RefreshCw, Send } from "lucide-react"; // アイコン追加
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { sendTestNotification, resetMySubscriptions } from "@/actions/debug-actions"; // 追加

type Props = {
    hideIfSubscribed?: boolean;
    className?: string;
};

export function PushNotificationManager({ hideIfSubscribed = false, className }: Props) {
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSupported, setIsSupported] = useState(false);
    const [isTesting, setIsTesting] = useState(false);
    const supabase = createClient();

    useEffect(() => {
        const hasServiceWorker = "serviceWorker" in navigator;
        const hasNotification = "Notification" in window;

        if (hasServiceWorker && hasNotification) {
            setIsSupported(true);
            checkSubscription();
        } else {
            setLoading(false);
        }
    }, []);

    async function checkSubscription() {
        try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            setIsSubscribed(!!subscription);
        } catch (e) {
            console.error("Subscription check failed", e);
        } finally {
            setLoading(false);
        }
    }

    // 既存のsubscribe関数 (そのまま)
    async function subscribe() {
        setLoading(true);
        try {
            const permission = await Notification.requestPermission();
            if (permission !== "granted") {
                toast.error("通知がブロックされました");
                setLoading(false);
                return;
            }

            const registration = await navigator.serviceWorker.ready;

            // 念のため既存があればunsubscribe
            const existingSub = await registration.pushManager.getSubscription();
            if (existingSub) await existingSub.unsubscribe();

            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
            });

            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const subJson = subscription.toJSON();
            await supabase.from("push_subscriptions").upsert({
                user_id: user.id,
                endpoint: subscription.endpoint,
                p256dh: subJson.keys?.p256dh || "",
                auth_key: subJson.keys?.auth || ""
            });

            setIsSubscribed(true);
            toast.success("登録しました！テスト送信を試してください");
        } catch (error) {
            console.error(error);
            toast.error("設定に失敗しました");
        } finally {
            setLoading(false);
        }
    }

    // ★追加: 修復（リセット）機能
    async function handleReset() {
        if (!confirm("通知設定をリセットして再登録しますか？")) return;
        setLoading(true);
        try {
            // 1. サーバーのデータを消す
            await resetMySubscriptions();

            // 2. ブラウザの登録を解除
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            if (subscription) await subscription.unsubscribe();

            // 3. Service Workerの更新チェック
            await registration.update();

            setIsSubscribed(false);
            toast.success("リセットしました。再度「有効にする」を押してください。");
        } catch (e) {
            toast.error("リセットに失敗しました");
        } finally {
            setLoading(false);
        }
    }

    // ★追加: テスト送信機能
    async function handleTest() {
        setIsTesting(true);
        try {
            const res = await sendTestNotification();
            if (res.success) {
                toast.success(res.message);
            } else {
                toast.error(res.error);
            }
        } catch {
            toast.error("通信エラー");
        } finally {
            setIsTesting(false);
        }
    }

    if (loading) {
        return (
            <div className={cn("p-4 bg-primary/5 rounded-2xl flex justify-center", className)}>
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
        );
    }

    if (!isSupported) {
        return <div className="p-4 text-xs text-slate-400">通知未対応の端末です</div>;
    }

    // 設定画面等で「有効」の場合でも、トラブルシューティング用に操作ボタンを表示する
    if (isSubscribed) {
        if (hideIfSubscribed) return null; // サイドバーなどでは隠す

        return (
            <div className={cn("p-4 bg-white rounded-2xl border border-slate-200 space-y-3", className)}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-green-600 font-bold text-sm">
                        <Bell className="h-4 w-4" /> 通知は有効です
                    </div>
                    <Button variant="outline" size="sm" onClick={handleTest} disabled={isTesting} className="h-8 text-xs">
                        {isTesting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3 mr-1" />}
                        テスト送信
                    </Button>
                </div>
                <div className="pt-2 border-t flex justify-end">
                    <Button variant="ghost" size="sm" onClick={handleReset} className="text-xs text-slate-400 hover:text-red-500 h-8">
                        <RefreshCw className="h-3 w-3 mr-1" />
                        調子が悪いときはリセット
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className={cn("p-4 bg-primary/5 rounded-2xl border border-primary/10 flex items-center justify-between gap-4", className)}>
            <div className="space-y-1">
                <p className="text-sm font-bold text-slate-800">プッシュ通知</p>
                <p className="text-[10px] text-slate-500">お知らせをリアルタイムで受信</p>
            </div>
            <Button onClick={subscribe} size="sm" className="rounded-xl font-bold h-9 bg-primary hover:bg-primary/90 shadow-sm">
                有効にする
            </Button>
        </div>
    );
}