"use client";

import { useState } from "react";
import { createInviteLink } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, Check, Loader2 } from "lucide-react";
import { toast } from "sonner"; // ★追加

export function InviteButton({ familyId }: { familyId: string }) {
    const [inviteUrl, setInviteUrl] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isCopied, setIsCopied] = useState(false);

    const handleGenerate = async () => {
        setIsLoading(true);
        try {
            const token = await createInviteLink(familyId);
            const url = `${window.location.origin}/invite/family/${token}`;
            setInviteUrl(url);
            toast.success("招待リンクを発行しました"); // ★変更
        } catch (e) {
            toast.error("エラーが発生しました"); // ★変更
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(inviteUrl);
        setIsCopied(true);
        toast.success("コピーしました"); // ★追加
        setTimeout(() => setIsCopied(false), 2000);
    };

    return (
        <div className="space-y-3">
            {!inviteUrl ? (
                <Button onClick={handleGenerate} disabled={isLoading} variant="outline" className="w-full h-10 rounded-xl border-slate-200 text-slate-600 hover:text-primary hover:bg-slate-50 font-bold">
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    招待リンクを発行する
                </Button>
            ) : (
                <div className="space-y-2">
                    <p className="text-xs text-slate-500">以下のリンクをコピーして、招待したい相手に送ってください（24時間有効）。</p>
                    <div className="flex gap-2">
                        <Input value={inviteUrl} readOnly className="bg-slate-50 font-mono text-xs rounded-xl h-10" />
                        <Button onClick={handleCopy} size="icon" variant="secondary" className="rounded-xl h-10 w-10 flex-shrink-0">
                            {isCopied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}