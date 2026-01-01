import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function OfflinePage() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center">
            <div className="bg-white p-8 md:p-12 rounded-[2.5rem] shadow-soft max-w-md w-full flex flex-col items-center border border-slate-100">
                <div className="bg-slate-100 p-6 rounded-full mb-6 text-slate-400">
                    <WifiOff className="h-12 w-12" strokeWidth={1.5} />
                </div>

                <h1 className="text-2xl font-extrabold text-slate-800 mb-2 font-poppins">
                    You are offline
                </h1>

                <p className="text-slate-500 text-sm mb-10 leading-relaxed font-medium">
                    インターネット接続がありません。<br />
                    接続を確認して再読み込みしてください。
                </p>

                <Button
                    onClick={() => window.location.reload()}
                    className="w-full h-14 rounded-2xl bg-primary hover:bg-primary/90 font-bold text-base shadow-lg"
                >
                    再読み込み
                </Button>
            </div>
        </div>
    );
}