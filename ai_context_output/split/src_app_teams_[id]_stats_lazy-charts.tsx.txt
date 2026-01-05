"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { EventForStats, Member } from "@/types/app";

// ここで動的インポートを行い、SSRを無効化します
const ChartsClient = dynamic(
    () => import('./charts-client').then(mod => mod.ChartsClient),
    {
        ssr: false,
        loading: () => (
            <div className="flex h-[500px] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
            </div>
        )
    }
);

type Props = {
    category: "school" | "general";
    events: EventForStats[];
    members: Member[];
};

export function LazyCharts(props: Props) {
    return <ChartsClient {...props} />;
}