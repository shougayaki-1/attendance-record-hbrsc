"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { toast } from "sonner";

export function RealtimeTracker() {
    const router = useRouter();
    const supabase = createClient();
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);
    
    const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // デバウンス付きリフレッシュ関数
    const debouncedRefresh = useCallback(() => {
        if (refreshTimeoutRef.current) {
            clearTimeout(refreshTimeoutRef.current);
        }
        refreshTimeoutRef.current = setTimeout(() => {
            router.refresh();
            refreshTimeoutRef.current = null;
        }, 2000); // 2秒待機
    }, [router]);

    useEffect(() => {
        // 現在のユーザーIDを取得
        supabase.auth.getUser().then(({ data }) => {
            setCurrentUserId(data.user?.id || null);
        });

        const channel = supabase
            .channel("app-db-changes")
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "attendances" },
                () => { debouncedRefresh(); }
            )
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "events" },
                () => { debouncedRefresh(); }
            )
            .on(
                "postgres_changes",
                { event: "INSERT", schema: "public", table: "announcements" },
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (payload: any) => {
                    // 自分以外が作成した時だけトーストを出す
                    if (payload.new.created_by !== currentUserId) {
                        toast.info("新しいお知らせが届きました", {
                            description: payload.new.title,
                            action: {
                                label: "見る",
                                onClick: () => router.push(`/information/${payload.new.id}`)
                            }
                        });
                    }
                    debouncedRefresh();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
            // クリーンアップ時にタイムアウトもクリア
            if (refreshTimeoutRef.current) {
                clearTimeout(refreshTimeoutRef.current);
            }
        };
    }, [router, supabase, currentUserId, debouncedRefresh]);

    return null;
}