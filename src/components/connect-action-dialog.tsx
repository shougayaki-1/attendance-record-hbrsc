"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation"; // ★追加
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { UserPlus, Loader2, KeyRound, Lock, QrCode, Users, Copy, Share2 } from "lucide-react";
import { acceptMemberInviteByCode, acceptMemberInvite } from "@/actions/member-invite-actions"; // ★acceptMemberInvite追加
import { createInviteLink, joinFamily } from "@/actions/family-actions"; // ★joinFamily追加
import { Scanner } from "@yudiel/react-qr-scanner";
import QRCode from "qrcode";
import Image from "next/image";

type Props = {
    familyId?: string;
};

export function ConnectActionDialog({ familyId }: Props) {
    const router = useRouter(); // ★追加
    const [open, setOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("code");

    // --- Tab 1: コード入力用 State ---
    const [code, setCode] = useState("");
    const [pin, setPin] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    // --- Tab 3: 家族招待用 State ---
    const [qrUrl, setQrUrl] = useState("");
    const [inviteLink, setInviteLink] = useState("");
    const [inviteLoading, setInviteLoading] = useState(false);

    // ダイアログが開かれたときに招待リンクを生成（家族招待タブ用）
    useEffect(() => {
        if (open && activeTab === "invite" && familyId && !qrUrl) {
            generateInviteQr();
        }
    }, [open, activeTab, familyId, qrUrl]);

    // ★共通: 連携実行処理 (NonStop対応)
    const executeJoinProcess = async (
        type: 'code' | 'member_token' | 'family_token',
        val1: string,
        val2?: string
    ) => {
        setIsSubmitting(true);
        // 家族参加時のようなローディングトーストを表示
        const toastId = toast.loading("連携処理中...", { description: "情報を確認して接続しています" });

        try {
            let res;
            if (type === 'code') {
                res = await acceptMemberInviteByCode(val1, val2 || "");
            } else if (type === 'member_token') {
                res = await acceptMemberInvite(val1);
            } else if (type === 'family_token') {
                res = await joinFamily(val1);
            }

            // 結果判定
            if (res && res.success) {
                toast.success("連携に成功しました！", { id: toastId });
                setOpen(false);
                setCode("");
                setPin("");
                router.refresh(); // 画面データを更新
            } else {
                // ★修正: 型定義に合わせて res?.error を削除
                const msg = res?.message || "連携に失敗しました";
                toast.error(msg, { id: toastId });
            }
        } catch (e) {
            console.error(e);
            toast.error("予期せぬエラーが発生しました", { id: toastId });
        } finally {
            setIsSubmitting(false);
        }
    };

    // コード入力ハンドラ
    const handleCodeSubmit = async () => {
        if (!code || !pin) {
            toast.error("コードとPINを入力してください");
            return;
        }
        await executeJoinProcess('code', code, pin);
    };

    // QRスキャンハンドラ
    const handleScan = (detectedCodes: { rawValue: string }[]) => {
        if (detectedCodes.length === 0 || isSubmitting) return; // 処理中は無視

        const rawValue = detectedCodes[0].rawValue;

        try {
            const url = new URL(rawValue);

            // 自サイトのURLかどうか確認
            if (url.origin === window.location.origin) {

                // パターン1: メンバー招待リンク (/invite/member/[token])
                const memberMatch = url.pathname.match(/\/invite\/member\/([^/]+)/);
                if (memberMatch) {
                    const token = memberMatch[1];
                    executeJoinProcess('member_token', token);
                    return;
                }

                // パターン2: 家族招待リンク (/invite/family/[token])
                const familyMatch = url.pathname.match(/\/invite\/family\/([^/]+)/);
                if (familyMatch) {
                    const token = familyMatch[1];
                    executeJoinProcess('family_token', token);
                    return;
                }

                // パターン3: オンボーディング用コードパラメータ (/onboarding?code=...&pin=...)
                if (url.pathname.startsWith("/onboarding")) {
                    const codeParam = url.searchParams.get("code");
                    const pinParam = url.searchParams.get("pin");
                    if (codeParam && pinParam) {
                        executeJoinProcess('code', codeParam, pinParam);
                        return;
                    }
                }
            }

            // どれにも当てはまらない場合（単なる遷移など）
            // window.location.href = rawValue; 
            // ↑誤検知で遷移するとUXが悪いため、明確にアプリ内リンクでなければ無視するか、エラーを出す方が安全です。
            // ここでは意図しないURLは無視します。

        } catch {
            // URLでない場合は無視
        }
    };

    // 家族招待QR生成
    const generateInviteQr = async () => {
        if (!familyId) return;
        setInviteLoading(true);
        try {
            const token = await createInviteLink(familyId);
            const url = `${window.location.origin}/invite/family/${token}`;
            setInviteLink(url);
            const dataUrl = await QRCode.toDataURL(url, { margin: 2, width: 300 });
            setQrUrl(dataUrl);
        } catch (e) {
            console.error(e);
            toast.error("招待リンクの生成に失敗しました");
        } finally {
            setInviteLoading(false);
        }
    };

    const handleCopyLink = () => {
        if (!inviteLink) return;
        navigator.clipboard.writeText(inviteLink);
        toast.success("招待リンクをコピーしました");
    };

    const handleShareLink = async () => {
        if (!inviteLink) return;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: "家族への招待",
                    text: "Attendanceアプリで家族連携しましょう。",
                    url: inviteLink,
                });
            } catch (error) { }
        } else {
            handleCopyLink();
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-soft gap-2 pl-3 pr-4">
                    <QrCode className="h-5 w-5" />
                    <span>QRコード / 連携</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] p-0 overflow-hidden gap-0 rounded-2xl">
                <DialogHeader className="p-6 pb-2">
                    <DialogTitle className="text-xl text-center">QRコード / 連携</DialogTitle>
                    <DialogDescription className="text-center">
                        チームや家族とつながる方法を選択してください
                    </DialogDescription>
                </DialogHeader>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <div className="px-6">
                        <TabsList className="grid w-full grid-cols-3 bg-slate-100 p-1 rounded-xl">
                            <TabsTrigger value="code" className="rounded-lg text-xs font-bold">コード入力</TabsTrigger>
                            <TabsTrigger value="scan" className="rounded-lg text-xs font-bold">QR読取</TabsTrigger>
                            <TabsTrigger value="invite" className="rounded-lg text-xs font-bold" disabled={!familyId}>家族招待</TabsTrigger>
                        </TabsList>
                    </div>

                    <div className="p-6 min-h-[350px]">
                        {/* 1. コード入力タブ */}
                        <TabsContent value="code" className="mt-0 space-y-4 animate-in fade-in slide-in-from-bottom-2">
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="code" className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                        <KeyRound className="h-3 w-3" /> 連携コード (6桁)
                                    </Label>
                                    <Input
                                        id="code"
                                        placeholder="CODE"
                                        className="font-mono uppercase text-2xl tracking-widest text-center h-14 rounded-xl border-2 focus-visible:ring-0 focus-visible:border-primary"
                                        maxLength={6}
                                        value={code}
                                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="pin" className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                        <Lock className="h-3 w-3" /> 認証PIN (4桁)
                                    </Label>
                                    <Input
                                        id="pin"
                                        placeholder="PIN"
                                        type="tel"
                                        className="font-mono text-2xl tracking-widest text-center h-14 rounded-xl border-2 focus-visible:ring-0 focus-visible:border-primary"
                                        maxLength={4}
                                        value={pin}
                                        onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                                    />
                                </div>
                                <Button
                                    onClick={handleCodeSubmit}
                                    disabled={isSubmitting || !code || !pin}
                                    className="w-full h-12 rounded-xl font-bold text-base mt-2"
                                >
                                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    連携する
                                </Button>
                                <p className="text-xs text-slate-400 text-center">
                                    チームから配布された招待状を確認してください
                                </p>
                            </div>
                        </TabsContent>

                        {/* 2. QRスキャンタブ */}
                        <TabsContent value="scan" className="mt-0 space-y-4 animate-in fade-in slide-in-from-bottom-2">
                            <div className="rounded-2xl overflow-hidden border-2 border-slate-200 aspect-square relative bg-black">
                                <Scanner
                                    onScan={handleScan}
                                    components={{ finder: true }}
                                    styles={{ container: { width: "100%", height: "100%" } }}
                                />
                                {isSubmitting && (
                                    <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white z-10 backdrop-blur-sm">
                                        <Loader2 className="h-10 w-10 animate-spin mb-2" />
                                        <span className="font-bold">処理中...</span>
                                    </div>
                                )}
                                <div className="absolute bottom-4 left-0 right-0 text-center">
                                    <span className="bg-black/50 text-white text-xs px-3 py-1 rounded-full backdrop-blur-sm">
                                        QRコードを枠内に入れてください
                                    </span>
                                </div>
                            </div>
                            <div className="text-center space-y-1">
                                <p className="text-sm font-bold text-slate-700">スキャンして自動連携</p>
                                <p className="text-xs text-slate-500">
                                    「子供の招待シート」や「家族の招待QR」を<br />読み取ると自動的に処理が始まります。
                                </p>
                            </div>
                        </TabsContent>

                        {/* 3. 家族招待タブ */}
                        <TabsContent value="invite" className="mt-0 space-y-4 animate-in fade-in slide-in-from-bottom-2 text-center">
                            {/* ... (既存のコードと同じ) ... */}
                            {inviteLoading ? (
                                <div className="flex flex-col items-center justify-center h-60 gap-4">
                                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                    <p className="text-sm text-slate-500">招待QRを作成中...</p>
                                </div>
                            ) : qrUrl ? (
                                <>
                                    <div className="border-4 border-white shadow-lg rounded-2xl overflow-hidden mx-auto w-fit">
                                        <Image src={qrUrl} alt="Family Invite QR" width={200} height={200} />
                                    </div>
                                    <div className="flex gap-2 justify-center w-full">
                                        <Button variant="outline" onClick={handleCopyLink} className="flex-1 rounded-xl h-10 border-slate-200 font-bold text-slate-600 hover:text-primary hover:bg-slate-50">
                                            <Copy className="mr-2 h-4 w-4" />
                                            コピー
                                        </Button>
                                        <Button variant="outline" onClick={handleShareLink} className="flex-1 rounded-xl h-10 border-slate-200 font-bold text-slate-600 hover:text-primary hover:bg-slate-50">
                                            <Share2 className="mr-2 h-4 w-4" />
                                            共有
                                        </Button>
                                    </div>
                                    <div className="space-y-1 bg-slate-50 p-3 rounded-xl text-left">
                                        <div className="flex items-center gap-2 text-primary font-bold text-sm mb-1">
                                            <Users className="h-4 w-4" />
                                            <span>家族を招待</span>
                                        </div>
                                        <p className="text-xs text-slate-500 leading-relaxed">
                                            配偶者やパートナーにこのQRを読み取ってもらうか、URLを送って招待してください。<br />
                                            <span className="text-orange-500 font-bold">※子供の予定や出欠を共有できます</span>
                                        </p>
                                    </div>
                                </>
                            ) : (
                                <div className="flex flex-col items-center justify-center h-60 gap-4">
                                    <p className="text-sm text-slate-400">家族グループが作成されていません</p>
                                </div>
                            )}
                        </TabsContent>
                    </div>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}