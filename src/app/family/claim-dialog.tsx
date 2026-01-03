"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { QrCode, X } from "lucide-react";
import { Scanner } from "@yudiel/react-qr-scanner";
import { toast } from "sonner";

type Props = {
    onScan: (code: string) => void;
};

export function QrScannerDialog({ onScan }: Props) {
    const [open, setOpen] = useState(false);

    const handleScan = (detectedCodes: { rawValue: string }[]) => {
        if (detectedCodes.length > 0) {
            const rawValue = detectedCodes[0].rawValue;

            let code = rawValue;

            try {
                const url = new URL(rawValue);
                const codeParam = url.searchParams.get("code");
                if (codeParam) {
                    code = codeParam;
                }
            } catch {
                code = rawValue.trim();
            }

            onScan(code);
            setOpen(false);
            toast.success("QRコードを読み取りました");
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="icon" className="shrink-0" title="QRコードをスキャン">
                    <QrCode className="h-5 w-5" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-black text-white border-slate-800">
                <DialogHeader className="p-4 bg-slate-900/50 absolute top-0 left-0 right-0 z-10">
                    <div className="flex justify-between items-center">
                        <DialogTitle className="text-sm font-bold text-white flex items-center gap-2">
                            <QrCode className="h-4 w-4" /> QRコードをスキャン
                        </DialogTitle>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-white hover:bg-white/20 rounded-full"
                            onClick={() => setOpen(false)}
                        >
                            <X className="h-5 w-5" />
                        </Button>
                    </div>
                </DialogHeader>

                <div className="aspect-square relative w-full bg-black">
                    {/* Scannerコンポーネント: audio プロパティを削除 */}
                    <Scanner
                        onScan={handleScan}
                        onError={(error) => console.error(error)}
                        components={{
                            finder: true, // 枠線表示のみ指定
                        }}
                        styles={{
                            container: { width: "100%", height: "100%" }
                        }}
                    />
                </div>

                <div className="p-4 text-center text-xs text-slate-400 bg-slate-900">
                    カメラへのアクセスを許可してください
                </div>
            </DialogContent>
        </Dialog>
    );
}