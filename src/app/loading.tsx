import { Loader2 } from "lucide-react";

export default function Loading() {
    return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#F8F9FA] z-50">
            <div className="bg-white p-8 rounded-[2rem] shadow-soft flex flex-col items-center animate-in fade-in zoom-in duration-300">
                <div className="relative">
                    <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping"></div>
                    <div className="relative bg-primary/10 p-4 rounded-full text-primary">
                        <Loader2 className="h-8 w-8 animate-spin" strokeWidth={3} />
                    </div>
                </div>
                <div className="mt-6 text-center">
                    <p className="font-display font-bold text-lg text-slate-800 tracking-tight">Attendance</p>
                    {/* 修正: LOADING... -> ロード中... */}
                    <p className="text-[10px] text-slate-400 font-medium mt-1 tracking-widest uppercase">ロード中...</p>
                </div>
            </div>
        </div>
    );
}