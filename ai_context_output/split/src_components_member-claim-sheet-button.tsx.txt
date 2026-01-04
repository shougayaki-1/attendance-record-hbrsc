"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Printer, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { generateInvitationPdf } from "@/lib/pdf-generator";

type Props = {
    teamName: string;
    memberName: string;
    claimCode: string;
    pin: string | null; // birthMonth -> pin に変更
    className?: string;
};

export function MemberClaimSheetButton({ teamName, memberName, claimCode, pin, className }: Props) {
    const [isGenerating, setIsGenerating] = useState(false);

    const handleGenerate = async () => {
        setIsGenerating(true);
        try {
            // URLパラメータとしてコードとPINを埋め込む
            // PINがない（古いデータなど）場合はQRには含めないが、基本必須とする
            const pinParam = pin ? `&pin=${pin}` : "";
            const url = `${window.location.origin}/onboarding?code=${claimCode}${pinParam}&mode=join`;

            const doc = await generateInvitationPdf([{
                teamName,
                memberName,
                code: claimCode,
                pin: pin || "----",
                url
            }]);

            // 保存
            doc.save(`invite_${memberName}.pdf`);
            toast.success("招待シートをダウンロードしました");

        } catch (e) {
            console.error(e);
            toast.error("PDF生成に失敗しました");
        } finally {
            setIsGenerating(false);
        }
    };

    if (!pin) return null; // PINがない（連携済み等）場合はボタンを出さない

    return (
        <Button
            variant="ghost"
            size="icon"
            onClick={(e) => { e.stopPropagation(); handleGenerate(); }}
            disabled={isGenerating}
            title="連携シート(PDF)を印刷"
            className={className}
        >
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4 text-slate-500" />}
        </Button>
    );
}