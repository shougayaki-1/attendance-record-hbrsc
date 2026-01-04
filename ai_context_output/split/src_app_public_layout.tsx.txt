import { Toaster } from "@/components/ui/sonner";
import { SignupPromptBanner } from "@/components/signup-prompt-banner"; // ★追加

export default function PublicLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen bg-[#F8F9FA] text-slate-800 font-sans flex flex-col">
            <header className="h-14 bg-white border-b flex items-center justify-center shadow-sm sticky top-0 z-10">
                <div className="font-bold text-primary text-lg">Attendance</div>
            </header>
            <main className="flex-1 w-full max-w-3xl mx-auto p-4 md:p-6 pb-24"> {/* pb-24でバナー分の余白確保 */}
                {children}
            </main>

            {/* ★追加: ログイン促進バナー */}
            <SignupPromptBanner />

            <Toaster />
        </div>
    );
}