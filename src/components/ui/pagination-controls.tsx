"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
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
    const pathname = usePathname();

    const page = searchParams.get("page") ?? "1";

    const createQueryString = (newPage: number) => {
        // 現在のURLパラメータをすべてコピー
        const params = new URLSearchParams(searchParams.toString());
        // pageだけを上書き
        params.set("page", newPage.toString());
        return params.toString();
    };

    return (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-100">
            <div className="text-xs text-slate-400 font-medium">
                取得対象合計 <span className="text-slate-600 font-bold">{totalCount}</span> 件
            </div>

            <div className="flex items-center gap-1">
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!hasPrevPage}
                    onClick={() => router.push(`${pathname}?${createQueryString(Number(page) - 1)}`)}
                    className="rounded-md min-h-11 px-3 border-slate-200"
                >
                    <ChevronLeft className="h-4 w-4 mr-1" /> 前へ
                </Button>

                <div aria-label={`現在 ${page} ページ`} className="flex items-center justify-center min-w-10 h-11 text-sm font-medium rounded-md">
                    {page}
                </div>

                <Button
                    variant="outline"
                    size="sm"
                    disabled={!hasNextPage}
                    onClick={() => router.push(`${pathname}?${createQueryString(Number(page) + 1)}`)}
                    className="rounded-md min-h-11 px-3 border-slate-200"
                >
                    次へ <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
            </div>
        </div>
    );
}