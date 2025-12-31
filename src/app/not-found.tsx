import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileQuestion, Home } from "lucide-react";

export default function NotFound() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center">
            <div className="bg-white p-8 md:p-12 rounded-[2.5rem] shadow-soft max-w-md w-full flex flex-col items-center border border-slate-100">
                <div className="bg-slate-50 p-6 rounded-full mb-6 text-slate-400 shadow-inner">
                    <FileQuestion className="h-12 w-12" strokeWidth={1.5} />
                </div>

                <h1 className="text-2xl font-extrabold text-slate-800 mb-2 font-poppins">
                    Page Not Found
                </h1>

                <p className="text-slate-500 text-sm mb-10 leading-relaxed font-medium">
                    お探しのページが見つかりませんでした。<br />
                    URLが変更されたか、削除された可能性があります。
                </p>

                <Button
                    asChild
                    className="w-full h-14 rounded-2xl bg-primary hover:bg-primary/90 font-bold text-base shadow-lg transition-transform active:scale-[0.98]"
                >
                    <Link href="/">
                        <Home className="mr-2 h-5 w-5" />
                        ホームに戻る
                    </Link>
                </Button>
            </div>

            <div className="mt-8 text-[10px] text-slate-300 font-display font-bold tracking-[0.2em]">
                ATTENDANCE RECORD
            </div>
        </div>
    );
}