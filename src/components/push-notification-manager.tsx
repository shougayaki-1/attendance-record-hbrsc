"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Bell, Loader2, BellOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Props = {
    hideIfSubscribed?: boolean;
    className?: string;
};

export function PushNotificationManager({ hideIfSubscribed = false, className }: Props) {
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSupported, setIsSupported] = useState(false);
    const supabase = createClient();

    useEffect(() => {
        // ブラウザが機能を持っているかチェック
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
            // Service Worker (custom-sw.js) の登録状況を確認
            let registration = await navigator.serviceWorker.getRegistration();

            // 登録がない、または別のファイルが登録されている場合は再登録
            if (!registration || !registration.active || registration.active.scriptURL.indexOf('custom-sw.js') === -1) {
                registration = await navigator.serviceWorker.register('/custom-sw.js');
            }

            const subscription = await registration.pushManager.getSubscription();
            setIsSubscribed(!!subscription);
        } catch (e) {
            console.error("Subscription check failed", e);
        } finally {
            setLoading(false);
        }
    }

    async function subscribe() {
        setLoading(true);
        try {
            const permission = await Notification.requestPermission();
            if (permission !== "granted") {
                toast.error("通知がブロックされました。ブラウザの設定を確認してください。");
                setLoading(false);
                return;
            }

            // 購読時にも Service Worker を確実に取得
            let registration = await navigator.serviceWorker.getRegistration();
            if (!registration || !registration.active || registration.active.scriptURL.indexOf('custom-sw.js') === -1) {
                registration = await navigator.serviceWorker.register('/custom-sw.js');
            }

            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
            });

            // Supabaseに保存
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
            toast.success("プッシュ通知を有効にしました");
        } catch (error) {
            console.error(error);
            toast.error("通知の設定に失敗しました");
        } finally {
            setLoading(false);
        }
    }

    // ロード中の表示
    if (loading) {
        return (
            <div className={cn("p-4 bg-primary/5 rounded-2xl border border-primary/10 flex items-center justify-center", className)}>
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
        );
    }

    // 非対応ブラウザの場合はメッセージを表示
    if (!isSupported) {
        return (
            <div className={cn("p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3", className)}>
                <BellOff className="h-5 w-5 text-slate-400" />
                <div className="space-y-0.5">
                    <p className="text-sm font-bold text-slate-500">通知未対応</p>
                    <p className="text-[10px] text-slate-400">この端末またはブラウザでは利用できません。</p>
                </div>
            </div>
        );
    }

    // 設定で「購読済みなら隠す」が有効で、実際に購読済みの場合は何も描画しない
    if (hideIfSubscribed && isSubscribed) return null;

    return (
        <div className={cn("p-4 bg-primary/5 rounded-2xl border border-primary/10 flex items-center justify-between gap-4 flex-wrap", className)}>
            <div className="space-y-1">
                <p className="text-sm font-bold text-slate-800">プッシュ通知</p>
                <p className="text-[10px] text-slate-500">お知らせや出欠の連絡をリアルタイムで受け取ります。</p>
            </div>
            {isSubscribed ? (
                <div className="flex items-center gap-2 text-green-600 text-xs font-bold bg-white px-3 py-2 rounded-xl shadow-sm border border-green-100 flex-shrink-0">
                    <Bell className="h-4 w-4" /> 有効
                </div>
            ) : (
                <Button onClick={subscribe} size="sm" className="rounded-xl font-bold h-9 bg-primary hover:bg-primary/90 shadow-sm flex-shrink-0">
                    有効にする
                </Button>
            )}
        </div>
    );
}