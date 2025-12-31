"use client";

import { useState } from "react";
import { createInviteLink } from "./actions"; // actions.ts も同じフォルダにある前提
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, Check, Loader2 } from "lucide-react";

export function InviteButton({ familyId }: { familyId: string }) {
    const [inviteUrl, setInviteUrl] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isCopied, setIsCopied] = useState(false);

    const handleGenerate = async () => {
        setIsLoading(true);
        try {
            const token = await createInviteLink(familyId);
            // 現在のURLのオリジンを取得してリンクを作成
            const url = `${window.location.origin}/invite/family/${token}`;
            setInviteUrl(url);
        } catch (e) {
            alert("エラーが発生しました");
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(inviteUrl);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    return (
        <div className="space-y-3">
            {!inviteUrl ? (
                <Button onClick={handleGenerate} disabled={isLoading} variant="outline">
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    招待リンクを発行する
                </Button>
            ) : (
                <div className="space-y-2">
                    <p className="text-xs text-gray-500">以下のリンクをコピーして、招待したい相手に送ってください（24時間有効）。</p>
                    <div className="flex gap-2">
                        <Input value={inviteUrl} readOnly className="bg-slate-50 font-mono text-xs" />
                        <Button onClick={handleCopy} size="icon" variant="secondary">
                            {isCopied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}