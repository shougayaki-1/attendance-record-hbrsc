"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation"; // ★usePathname追加
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
    hasNextPage: boolean;
    hasPrevPage: boolean;
    totalCount: number;
};

export function PaginationControls({ hasNextPage, hasPrevPage, totalCount }: Props) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const pathname = usePathname(); // ★現在のパスを取得

    const page = searchParams.get("page") ?? "1";
    const per_page = searchParams.get("per_page") ?? "10";

    return (
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <div className="text-xs text-slate-400">
                Total {totalCount} items
            </div>

            <div className="flex gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!hasPrevPage}
                    onClick={() => {
                        // ★修正: pathnameを使って、現在のページでパラメータだけ変える
                        router.push(`${pathname}?page=${Number(page) - 1}&per_page=${per_page}`);
                    }}
                    className="rounded-xl h-9 px-3 gap-1"
                >
                    <ChevronLeft className="h-4 w-4" /> Prev
                </Button>

                <div className="flex items-center justify-center px-2 min-w-[2rem] text-sm font-bold text-slate-700">
                    {page}
                </div>

                <Button
                    variant="outline"
                    size="sm"
                    disabled={!hasNextPage}
                    onClick={() => {
                        // ★修正
                        router.push(`${pathname}?page=${Number(page) + 1}&per_page=${per_page}`);
                    }}
                    className="rounded-xl h-9 px-3 gap-1"
                >
                    Next <ChevronRight className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}