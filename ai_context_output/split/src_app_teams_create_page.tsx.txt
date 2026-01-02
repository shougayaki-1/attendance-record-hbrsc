import { CreateTeamWizard } from "@/app/onboarding/create-team-wizard";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function CreateTeamPage() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-4">
            <div className="w-full max-w-lg space-y-4">
                {/* 戻るボタン */}
                <Button variant="ghost" asChild className="text-slate-400 hover:text-slate-600 hover:bg-transparent pl-0">
                    <Link href="/">
                        <ArrowLeft className="mr-2 h-4 w-4" /> キャンセル
                    </Link>
                </Button>

                {/* オンボーディングと同じウィザードを表示 */}
                <CreateTeamWizard />
            </div>
        </div>
    );
}