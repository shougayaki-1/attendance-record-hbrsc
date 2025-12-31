import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileQuestion, ArrowLeft } from "lucide-react";

export default function NotFound() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FA] p-4 text-center">
            <div className="bg-white p-8 rounded-3xl shadow-soft max-w-md w-full flex flex-col items-center">
                <div className="bg-primary/10 p-6 rounded-full mb-6">
                    <FileQuestion className="h-12 w-12 text-primary" />
                </div>

                <h1 className="text-2xl font-poppins font-extrabold text-slate-800 mb-2">
                    Page Not Found
                </h1>

                <p className="text-slate-500 mb-8 leading-relaxed">
                    お探しのページが見つかりませんでした。<br />
                    URLが間違っているか、削除された可能性があります。
                </p>

                <Button asChild className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold text-base shadow-md">
                    <Link href="/">
                        <ArrowLeft className="mr-2 h-5 w-5" />
                        ホームに戻る
                    </Link>
                </Button>
            </div>

            <div className="mt-8 text-xs text-slate-400 font-display font-bold tracking-widest">
                ATTENDANCE RECORD
            </div>
        </div>
    );
}