"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { toast } from "sonner";

export function RealtimeTracker() {
    const router = useRouter();
    const supabase = createClient();
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);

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
                () => { router.refresh(); }
            )
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "events" },
                () => { router.refresh(); }
            )
            .on(
                "postgres_changes",
                { event: "INSERT", schema: "public", table: "announcements" },
                (payload) => {
                    // 自分以外が作成した時だけトーストを出す
                    // (DBにcreated_byカラムがある前提。なければProfiles等で判定が必要)
                    if (payload.new.created_by !== currentUserId) {
                        toast.info("新しいお知らせが届きました", {
                            description: payload.new.title,
                            action: {
                                label: "見る",
                                onClick: () => router.push(`/information/${payload.new.id}`)
                            }
                        });
                    }
                    router.refresh();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [router, supabase, currentUserId]);

    return null;
}