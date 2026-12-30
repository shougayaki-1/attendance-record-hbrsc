"use client";

import { mergeDisplayRows } from "@/features/attendance-navigation/presentation";
import { useState, useEffect } from "react";
import { AnnouncementCard } from "@/components/announcement-card";
import { AnnouncementWithTeam } from "@/types/app";

type Props = {
    announcements: AnnouncementWithTeam[];
    currentUserId: string;
};

export function DashboardAnnouncementsClient({ announcements: initialAnnouncements, currentUserId }: Props) {
    const [optimisticAnnouncements, setOptimisticAnnouncements] = useState<AnnouncementWithTeam[]>([]);

    useEffect(() => {
        // 追加リスナー
        const handleAdd = (e: CustomEvent<AnnouncementWithTeam>) => {
            setOptimisticAnnouncements((prev) => [e.detail, ...prev]);
        };

        // 削除（ロールバック）リスナー
        const handleRemove = (e: CustomEvent<string>) => {
            setOptimisticAnnouncements((prev) => prev.filter(item => item.id !== e.detail));
        };

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.addEventListener('OPTIMISTIC_INFO_ADD' as any, handleAdd as any);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.addEventListener('OPTIMISTIC_INFO_REMOVE' as any, handleRemove as any);

        return () => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            window.removeEventListener('OPTIMISTIC_INFO_ADD' as any, handleAdd as any);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            window.removeEventListener('OPTIMISTIC_INFO_REMOVE' as any, handleRemove as any);
        };
    }, []);

    useEffect(() => {
        setOptimisticAnnouncements([]);
    }, [initialAnnouncements]);

    // 作成日時順（新しい順）
    const displayList = mergeDisplayRows(optimisticAnnouncements,initialAnnouncements)
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .slice(0, 5);

    if (displayList.length === 0) {
        return (
            <div className="p-4 bg-white rounded-lg border text-sm text-center text-slate-600">
                新しいお知らせはありません
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {displayList.map((info) => (
                <div key={info.id} className={info.id.startsWith("temp-") ? "opacity-70 pointer-events-none" : ""}>
                    <AnnouncementCard announcement={info} currentUserId={currentUserId} />
                </div>
            ))}
        </div>
    );
}