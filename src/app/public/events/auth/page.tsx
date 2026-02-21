import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { AuthClient } from "./auth-client";

export default function PublicAuthPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 gap-4 text-slate-500">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm font-bold">読み込み中...</p>
            </div>
        }>
            <AuthClient />
        </Suspense>
    );
}