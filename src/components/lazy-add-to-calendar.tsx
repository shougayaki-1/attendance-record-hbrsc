"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// AddToCalendarButtonをクライアントサイドのみで読み込む設定
export const LazyAddToCalendarButton = dynamic(
    () => import("@/components/add-to-calendar").then((mod) => mod.AddToCalendarButton),
    {
        ssr: false, // クライアントコンポーネント内なのでこれはOK
        loading: () => <Skeleton className="h-9 w-32 rounded-md" />
    }
);