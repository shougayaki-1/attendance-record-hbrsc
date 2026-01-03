"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Printer, Loader2 } from "lucide-react";
import { toast } from "sonner";
import QRCode from "qrcode";
import jsPDF from "jspdf";

type Props = {
    teamName: string;
    memberName: string;
    claimCode: string;
    birthMonth: number;
    className?: string;
};

export function MemberClaimSheetButton({ teamName, memberName, claimCode, birthMonth, className }: Props) {
    const [isGenerating, setIsGenerating] = useState(false);

    const generatePdf = async () => {
        setIsGenerating(true);
        try {
            // 1. QRコードの生成
            // URLパラメータとしてコードと誕生月を埋め込む
            const url = `${window.location.origin}/family?code=${claimCode}&month=${birthMonth}`;
            const qrDataUrl = await QRCode.toDataURL(url, {
                width: 200,
                margin: 1,
                errorCorrectionLevel: 'M'
            });

            // 2. PDFの生成 (A4縦)
            const doc = new jsPDF();
            const width = doc.internal.pageSize.getWidth();

            // フォント設定 (日本語対応のため、実際にはフォントのロードが必要だが、
            // 標準フォントで英数字中心 + 日本語部分は文字化けする可能性があるため、
            // 本番環境ではGoogle Fonts等からNotoSansJPのttfを読み込んでaddFileToVFSする必要がある。
            // ここでは簡易的に実装するが、日本語が出ない場合は英語にするかフォント追加が必要)
            // ※簡易実装のため、日本語を使わずにレイアウトするか、または画像化する手法があるが、
            // ここではコンセプト実装として標準フォントを使用します。

            // ヘッダー
            doc.setFontSize(24);
            doc.setFont("helvetica", "bold");
            doc.text("Attendance App", width / 2, 20, { align: "center" });

            doc.setFontSize(12);
            doc.setFont("helvetica", "normal");
            doc.text("Member Connection Sheet", width / 2, 30, { align: "center" });

            // 枠線
            doc.setLineWidth(0.5);
            doc.rect(20, 40, width - 40, 160);

            // チーム・メンバー名 (日本語は文字化け回避のため英語表記か、今回はプレースホルダー的に処理)
            // ※本格的な日本語PDF出力には `doc.addFont` が必須です。
            doc.setFontSize(16);
            doc.text(`Team: ${teamName}`, width / 2, 60, { align: "center" });
            doc.text(`Member: ${memberName}`, width / 2, 70, { align: "center" });

            // コード表示エリア
            doc.setFillColor(240, 240, 240);
            doc.rect(40, 85, width - 80, 40, "F");

            doc.setFontSize(14);
            doc.text("Claim Code:", width / 2, 100, { align: "center" });

            doc.setFontSize(32);
            doc.setFont("courier", "bold");
            doc.text(claimCode, width / 2, 115, { align: "center" });

            // 誕生月
            doc.setFontSize(14);
            doc.setFont("helvetica", "normal");
            doc.text(`Birth Month: ${birthMonth}`, width / 2, 140, { align: "center" });

            // QRコード
            doc.addImage(qrDataUrl, "PNG", (width - 60) / 2, 150, 60, 60);

            doc.setFontSize(10);
            doc.text("Scan to connect with your family account", width / 2, 220, { align: "center" });

            // 保存
            doc.save(`claim_sheet_${memberName}.pdf`);
            toast.success("PDFをダウンロードしました");

        } catch (e) {
            console.error(e);
            toast.error("PDF生成に失敗しました");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <Button
            variant="ghost"
            size="icon"
            onClick={(e) => { e.stopPropagation(); generatePdf(); }}
            disabled={isGenerating}
            title="連携シート(PDF)を印刷"
            className={className}
        >
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4 text-slate-500" />}
        </Button>
    );
}