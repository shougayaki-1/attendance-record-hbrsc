"use client";
import dynamic from "next/dynamic";
import { useState, type ComponentProps } from "react";
import type { ReadStats } from "./read-stats";
import { Button } from "@/components/ui/button";

const Stats = dynamic(() => import("./read-stats").then((mod) => mod.ReadStats), {
    ssr: false,
    loading: () => <p role="status">既読状況を読み込み中…</p>,
});

export function LazyReadStats(props: ComponentProps<typeof ReadStats>) {
    const [show, setShow] = useState(false);
    return show ? <Stats {...props} /> : <Button type="button" variant="outline" onClick={() => setShow(true)}>既読状況を見る</Button>;
}
