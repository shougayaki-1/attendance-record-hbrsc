"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";
import { formatJst, shouldHideTime } from "@/lib/date-utils"; // ★追加
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { EventWithTeam, EventWithMyAttendance } from "@/types/app";

type Props = {
    events: EventWithTeam[];
    currentUserId: string;
    familyMembers: any[];
};

export function DashboardEventsClient({ events: initialEvents, currentUserId, familyMembers }: Props) {
    const [optimisticEvents, setOptimisticEvents] = useState<EventWithTeam[]>([]);

    useEffect(() => {
        const handleAdd = (e: CustomEvent<EventWithMyAttendance>) => {
            const now = new Date();
            now.setHours(0, 0, 0, 0);
            if (new Date(e.detail.start_at) >= now) {
                setOptimisticEvents((prev) => [e.detail, ...prev]);
            }
        };

        const handleRemove = (e: CustomEvent<string>) => {
            setOptimisticEvents((prev) => prev.filter(item => item.id !== e.detail));
        };

        window.addEventListener('OPTIMISTIC_EVENT_ADD' as any, handleAdd);
        window.addEventListener('OPTIMISTIC_EVENT_REMOVE' as any, handleRemove);

        return () => {
            window.removeEventListener('OPTIMISTIC_EVENT_ADD' as any, handleAdd);
            window.removeEventListener('OPTIMISTIC_EVENT_REMOVE' as any, handleRemove);
        };
    }, []);

    useEffect(() => {
        setOptimisticEvents([]);
    }, [initialEvents]);

    const displayEvents = [...optimisticEvents, ...initialEvents]
        .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime())
        .slice(0, 5);

    if (displayEvents.length === 0) {
        return (
            <div className="p-10 bg-white rounded-3xl border-2 border-dashed text-center text-slate-400">
                予定はありません
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {displayEvents.map((event) => {
                const isOptimistic = event.id.startsWith("temp-");
                // ★追加: 時間非表示判定
                const hideTime = shouldHideTime(event.start_at, event.end_at);

                const targetChildren = familyMembers.filter(child => {
                    if (child.team_id !== event.team_id) return false;
                    if ((!event.target_grad_years?.length) && (!event.target_group_ids?.length)) return true;
                    const isGradMatch = event.target_grad_years?.includes(child.graduation_year || 0);
                    const isGroupMatch = child.group_members?.some((gm: any) => event.target_group_ids?.includes(gm.group_id));
                    return isGradMatch || isGroupMatch;
                });

                return (
                    <Card key={event.id} className={`border-0 shadow-soft rounded-3xl overflow-hidden bg-white ${isOptimistic ? "opacity-70 border-dashed" : ""}`}>
                        <Link
                            href={isOptimistic ? "#" : `/events/${event.id}`}
                            className={`block p-5 hover:bg-slate-50 transition-colors ${isOptimistic ? "pointer-events-none" : ""}`}
                        >
                            <div className="flex gap-4 items-start">
                                <div className="w-14 h-14 bg-primary-light rounded-2xl flex flex-col items-center justify-center text-primary flex-shrink-0 border border-blue-100 mt-0.5">
                                    <span className="text-sm font-bold">{formatJst(event.start_at, "M/d")}</span>
                                    <span className="text-[10px] font-bold opacity-70">{formatJst(event.start_at, "E")}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-col gap-1.5 mb-2">
                                        <h3 className="font-bold text-slate-800 leading-snug break-words">
                                            {event.title}
                                            {isOptimistic && <span className="text-[9px] text-slate-400 ml-2 font-normal">(作成中)</span>}
                                        </h3>
                                        {event.teams?.name && (
                                            <div className="flex flex-wrap">
                                                <Badge variant="outline" className="text-[9px] font-bold h-auto py-0.5 bg-white text-slate-500 whitespace-normal">
                                                    {event.teams.name}
                                                </Badge>
                                            </div>
                                        )}
                                    </div>
                                    {/* ★修正: 時間表示の制御 */}
                                    {!hideTime && (
                                        <div className="text-xs text-slate-400">
                                            <Clock size={12} className="inline mr-1" />
                                            {formatJst(event.start_at, "HH:mm")}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </Link>
                        {!isOptimistic && targetChildren.map((child: any) => {
                            const att = event.attendances?.find((a: any) => a.member_id === child.id);
                            const status = att?.status || "undecided";
                            const note = att?.note || "";

                            return (
                                <div key={child.id} className="bg-slate-50/80 p-4 border-t space-y-2">
                                    <span className="text-xs font-bold text-slate-600">{child.name}の出欠</span>
                                    <AttendanceToggle
                                        eventId={event.id}
                                        memberId={child.id}
                                        initialStatus={status}
                                        initialNote={note}
                                    />
                                </div>
                            );
                        })}
                    </Card>
                );
            })}
        </div>
    );
}