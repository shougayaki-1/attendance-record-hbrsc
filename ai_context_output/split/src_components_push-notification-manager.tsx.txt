"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Bell, Loader2, RefreshCw, Send, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";
import { cn } from "@/lib/utils";
import { sendTestNotification, resetMySubscriptions } from "@/actions/debug-actions";
import { env } from "@/env";

type Props = {
    hideIfSubscribed?: boolean;
    className?: string;
};

export function PushNotificationManager({ hideIfSubscribed = false, className }: Props) {
    const confirm = useConfirm();
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSupported, setIsSupported] = useState(false);
    const [isTesting, setIsTesting] = useState(false);
    const [testFailed, setTestFailed] = useState(false);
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
            // Service Workerの準備完了を待つが、登録がない場合に無限ロードになるのを防ぐためタイムアウトを設定
            const registration = await Promise.race([
                navigator.serviceWorker.ready,
                new Promise<ServiceWorkerRegistration | null>((resolve) => 
                    setTimeout(() => resolve(null), 2000)
                )
            ]);

            // タイムアウトまたは未完了の場合、明示的に登録状況を確認
            let activeReg: ServiceWorkerRegistration | null = registration;
            if (!activeReg) {
                const regs = await navigator.serviceWorker.getRegistrations();
                if (regs.length > 0) {
                    // ★修正: 配列要素がundefinedでないかチェック
                    activeReg = regs[0] ?? null;
                }
            }

            if (activeReg) {
                const subscription = await activeReg.pushManager.getSubscription();
                setIsSubscribed(!!subscription);
            }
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
                toast.error("通知がブロックされました");
                setLoading(false);
                return;
            }

            // 登録を確実にするため、readyを待つ前に登録を試みる（または取得する）
            let registration = await navigator.serviceWorker.getRegistration();
            if (!registration) {
                 // sw.js が存在すると仮定して登録を試みる
                 registration = await navigator.serviceWorker.register('/sw.js');
            }
            
            // 登録待ち
            if (registration && !registration.active) {
                 await navigator.serviceWorker.ready;
            }

            // registrationが取得できない場合は中断
            if (!registration) {
                throw new Error("Service Worker registration failed");
            }

            // 念のため既存があればunsubscribe
            const existingSub = await registration.pushManager.getSubscription();
            if (existingSub) await existingSub.unsubscribe();

            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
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
            setTestFailed(false);
            toast.success("登録しました！");
        } catch (error) {
            console.error(error);
            toast.error("設定に失敗しました");
        } finally {
            setLoading(false);
        }
    }

    async function handleReset() {
        if (!(await confirm({
            title: "通知設定のリセット",
            description: "通知設定をリセットして再登録しますか？",
            confirmText: "リセットする",
        }))) return;
        setLoading(true);
        try {
            await resetMySubscriptions();
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            if (subscription) await subscription.unsubscribe();
            await registration.update();

            setIsSubscribed(false);
            setTestFailed(false);
            toast.success("リセットしました。再度「有効にする」を押してください。");
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("リセットに失敗しました");
        } finally {
            setLoading(false);
        }
    }

    async function handleTest() {
        setIsTesting(true);
        try {
            const res = await sendTestNotification();
            if (res.success) {
                toast.success(res.message);
                setTestFailed(false);
            } else {
                toast.error(res.error);
                setTestFailed(true);
            }
        } catch {
            toast.error("通信エラー");
            setTestFailed(true);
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

    if (isSubscribed) {
        if (hideIfSubscribed) return null;

        return (
            <div className={cn("p-4 bg-white rounded-2xl border border-slate-200 space-y-3", className)}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-green-600 font-bold text-sm">
                        <Bell className="h-4 w-4" /> 通知は有効です
                    </div>
                    <Button variant="outline" size="sm" onClick={handleTest} disabled={isTesting} className="h-8 text-xs">
                        {isTesting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3 mr-1" />}
                        テスト
                    </Button>
                </div>
                
                {testFailed ? (
                    <div className="pt-2 border-t bg-red-50 p-2 rounded-lg mt-2">
                        <p className="text-xs text-red-600 mb-2 font-bold flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            通知が届かない場合
                        </p>
                        <Button variant="destructive" size="sm" onClick={handleReset} className="w-full h-8 text-xs">
                            <RefreshCw className="h-3 w-3 mr-1" />
                            設定を修復する (リセット)
                        </Button>
                    </div>
                ) : (
                    <div className="pt-2 border-t flex justify-end">
                        <p className="text-[10px] text-slate-400">通知が来ない場合はテスト送信を行ってください</p>
                    </div>
                )}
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