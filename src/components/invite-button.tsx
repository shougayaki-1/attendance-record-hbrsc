"use client";

import { useState } from "react";
import { createInviteLink } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, Check, Loader2, QrCode, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import Image from "next/image";

export function InviteButton({ familyId }: { familyId: string }) {
    const [inviteUrl, setInviteUrl] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isCopied, setIsCopied] = useState(false);

    const [showQr, setShowQr] = useState(false);
    const [qrDataUrl, setQrDataUrl] = useState("");

    const handleGenerate = async () => {
        setIsLoading(true);
        try {
            const token = await createInviteLink(familyId);
            const url = `${window.location.origin}/invite/family/${token}`;
            setInviteUrl(url);

            const QRCode = (await import("qrcode")).default;
            const qrUrl = await QRCode.toDataURL(url, { margin: 2, width: 300 });
            setQrDataUrl(qrUrl);

            toast.success("招待リンクを発行しました");
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("エラーが発生しました");
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(inviteUrl);
        setIsCopied(true);
        toast.success("コピーしました");
        setTimeout(() => setIsCopied(false), 2000);
    };

    const handleShare = async () => {
        if (!inviteUrl) return;

        if (navigator.share) {
            try {
                await navigator.share({
                    title: "家族への招待",
                    text: "Attendanceアプリで家族連携しましょう。以下のリンクから参加してください。",
                    url: inviteUrl,
                });
                toast.success("共有メニューを開きました");
            } catch (_error) { // eslint-disable-line @typescript-eslint/no-unused-vars
                // console.log("Share canceled or failed", error);
            }
        } else {
            handleCopy();
        }
    };

    return (
        <div className="space-y-3">
            {!inviteUrl ? (
                <Button onClick={handleGenerate} disabled={isLoading} variant="outline" className="w-full h-10 rounded-xl border-slate-200 text-slate-600 hover:text-primary hover:bg-slate-50 font-bold">
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    招待リンクを発行する
                </Button>
            ) : (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
                    <p className="text-xs text-slate-500">以下のリンクを家族に送ってください（24時間有効）。</p>

                    <div className="flex gap-2">
                        <Input value={inviteUrl} readOnly className="bg-slate-50 font-mono text-xs rounded-xl h-10 flex-1 min-w-0" />
                        
                        <Button onClick={handleShare} size="icon" className="rounded-xl h-10 w-10 flex-shrink-0 bg-blue-600 hover:bg-blue-700 shadow-sm text-white" title="シェア">
                            <Share2 className="h-4 w-4" />
                        </Button>

                        <Button onClick={handleCopy} size="icon" variant="outline" className="rounded-xl h-10 w-10 flex-shrink-0 border-slate-200 text-slate-600 hover:bg-slate-50" title="コピー">
                            {isCopied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                        </Button>
                        
                        <Button onClick={() => setShowQr(true)} size="icon" variant="outline" className="rounded-xl h-10 w-10 flex-shrink-0 border-slate-200 text-slate-600 hover:bg-slate-50" title="QRコード">
                            <QrCode className="h-5 w-5" />
                        </Button>
                    </div>
                </div>
            )}

            <Dialog open={showQr} onOpenChange={setShowQr}>
                <DialogContent className="sm:max-w-sm text-center">
                    <DialogHeader>
                        <DialogTitle>家族招待QRコード</DialogTitle>
                        <DialogDescription>
                            招待したい相手のスマホカメラで読み取ってください。
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex justify-center py-4">
                        {qrDataUrl && (
                            <div className="border-4 border-white shadow-lg rounded-xl overflow-hidden">
                                <Image
                                    src={qrDataUrl}
                                    alt="Invite QR Code"
                                    width={250}
                                    height={250}
                                    className="w-full h-auto"
                                />
                            </div>
                        )}
                    </div>

                    <p className="text-xs text-slate-400 bg-slate-50 p-2 rounded-lg">
                        ※このQRコードは24時間有効です。<br />
                        読み取ると家族グループへの参加画面が開きます。
                    </p>
                </DialogContent>
            </Dialog>
        </div>
    );
}