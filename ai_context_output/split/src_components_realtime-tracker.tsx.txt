"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { toast } from "sonner";

export function RealtimeTracker() {
    const router = useRouter();
    const supabase = createClient();

    useEffect(() => {
        // チャンネルを作成して購読
        const channel = supabase
            .channel("app-db-changes")
            // 1. 出欠テーブルの変更を監視
            .on(
                "postgres_changes",
                {
                    event: "*", // INSERT, UPDATE, DELETE すべて
                    schema: "public",
                    table: "attendances",
                },
                () => {
                    // 変更があったら画面を更新
                    router.refresh();
                }
            )
            // 2. イベントテーブルの変更を監視 (新規作成など)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "events",
                },
                () => {
                    router.refresh();
                }
            )
            // 3. お知らせテーブルの変更を監視
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "announcements",
                },
                (payload) => {
                    // お知らせは新規投稿時にトーストを出してみる
                    if (payload.eventType === "INSERT") {
                        toast.info("新しいお知らせが届きました");
                    }
                    router.refresh();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [router, supabase]);

    return null; // 画面には何も表示しない
}