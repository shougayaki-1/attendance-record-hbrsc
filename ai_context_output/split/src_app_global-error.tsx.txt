"use client";

import { useEffect } from "react";

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <html>
            <body className="bg-[#F8F9FA] text-slate-800 antialiased font-sans">
                <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center">
                    <div className="bg-white p-8 rounded-3xl shadow-lg max-w-md w-full">
                        <h2 className="text-2xl font-bold mb-4 text-red-600">Critical Error</h2>
                        <p className="text-slate-500 mb-8">
                            アプリケーションに致命的なエラーが発生しました。
                        </p>
                        <button
                            onClick={() => reset()}
                            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-colors"
                        >
                            アプリケーションを再起動
                        </button>
                    </div>
                </div>
            </body>
        </html>
    );
}