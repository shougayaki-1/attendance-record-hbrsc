"use client";

import * as React from "react";
import { format, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import Link from "next/link";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Drawer,
    DrawerContent,
    DrawerHeader,
    DrawerTitle,
    DrawerDescription,
    DrawerFooter,
    DrawerClose,
} from "@/components/ui/drawer";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
    SheetFooter,
    SheetClose,
} from "@/components/ui/sheet";
import { Clock, MapPin, AlignLeft, Shield } from "lucide-react";
import { AddToCalendarButton } from "@/components/add-to-calendar";
import { LocationMapPreview } from "@/components/lazy-location-picker";
import { shouldHideTime } from "@/lib/date-utils"; // ★追加

type EventType = {
    id: string;
    title: string;
    start_at: string;
    end_at: string | null;
    location: string | null;
    location_url?: string | null;
    location_latitude?: number | null;
    location_longitude?: number | null;
    description: string | null;
    team_id: string;
    teams: { name: string };
};

type Props = {
    event: EventType | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export function EventDetailView({ event, open, onOpenChange }: Props) {
    const isDesktop = useMediaQuery("(min-width: 768px)");

    if (!event) return null;

    // ★追加: 時間非表示判定
    const hideTime = shouldHideTime(event.start_at, event.end_at);

    const Content = (
        <div className="space-y-8 py-2">
            {/* 時間 */}
            <div className="flex items-start gap-5">
                <div className="bg-blue-50 p-3 rounded-full">
                    <Clock className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                    <h4 className="font-bold text-sm text-gray-400 mb-1.5 uppercase tracking-wide">日時</h4>
                    <p className="text-xl font-bold text-gray-900 leading-tight">
                        {format(parseISO(event.start_at), "M月d日 (E)", { locale: ja })}
                    </p>
                    {/* ★修正: 時間表示制御 */}
                    {!hideTime && (
                        <p className="text-lg text-gray-600 mt-1">
                            {format(parseISO(event.start_at), "HH:mm")}
                            {event.end_at && ` 〜 ${format(parseISO(event.end_at), "HH:mm")}`}
                        </p>
                    )}
                </div>
            </div>

            {/* 場所 */}
            {event.location && (
                <div className="flex items-start gap-5">
                    <div className="bg-orange-50 p-3 rounded-full">
                        <MapPin className="h-5 w-5 text-orange-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-sm text-gray-400 mb-1.5 uppercase tracking-wide">場所</h4>
                        <p className="text-lg font-medium text-gray-900 leading-snug">{event.location}</p>
                        <LocationMapPreview
                            value={{
                                name: event.location ?? "",
                                latitude: event.location_latitude ?? null,
                                longitude: event.location_longitude ?? null,
                                url: event.location_url ?? "",
                            }}
                            className="mt-3"
                        />
                    </div>
                </div>
            )}

            {/* 詳細メモ */}
            {event.description && (
                <div className="flex items-start gap-5">
                    <div className="bg-slate-50 p-3 rounded-full">
                        <AlignLeft className="h-5 w-5 text-slate-600" />
                    </div>
                    <div>
                        <h4 className="font-bold text-sm text-gray-400 mb-1.5 uppercase tracking-wide">詳細</h4>
                        <p className="text-base text-gray-700 whitespace-pre-wrap leading-relaxed">
                            {event.description}
                        </p>
                    </div>
                </div>
            )}

            {/* メタ情報 */}
            <div className="border-t pt-8 mt-10">
                <div className="flex items-center gap-2 text-xs text-gray-300 justify-center">
                    <Shield className="h-3 w-3" />
                    Event ID: {event.id.slice(0, 8)}...
                </div>
            </div>
        </div>
    );

    // --- デスクトップ用 (Sheet) ---
    if (isDesktop) {
        return (
            <Sheet open={open} onOpenChange={onOpenChange}>
                <SheetContent className="sm:max-w-lg overflow-y-auto p-8">
                    <SheetHeader className="text-left border-b pb-6 mb-8">
                        <div className="flex items-center justify-between mb-3">
                            <Badge variant="secondary" className="text-sm px-3 py-0.5">
                                {event.teams.name}
                            </Badge>
                            <AddToCalendarButton event={event} />
                        </div>
                        <SheetTitle className="text-3xl font-extrabold text-gray-900 leading-tight">
                            {event.title}
                        </SheetTitle>
                        <SheetDescription className="text-base text-gray-500 mt-1">
                            イベントの詳細情報を確認できます。
                        </SheetDescription>
                    </SheetHeader>

                    {Content}

                    <SheetFooter className="mt-8 flex-col gap-2 sm:flex-col">
                        <Button asChild className="w-full text-base">
                            <Link href={`/events/${event.id}`}>詳細ページへ移動</Link>
                        </Button>
                        <SheetClose asChild>
                            <Button variant="outline" size="lg" className="w-full text-base">閉じる</Button>
                        </SheetClose>
                    </SheetFooter>
                </SheetContent>
            </Sheet>
        );
    }

    // --- モバイル用 (Drawer) ---
    return (
        <Drawer open={open} onOpenChange={onOpenChange}>
            <DrawerContent>
                <div className="mx-auto w-full max-w-sm">
                    <DrawerHeader className="mt-4 pb-0">
                        <div className="flex justify-between items-center mb-3 px-2">
                            <Badge variant="secondary" className="px-3 py-1 text-xs">
                                {event.teams.name}
                            </Badge>
                            <AddToCalendarButton event={event} />
                        </div>
                        <DrawerTitle className="text-2xl font-bold text-center leading-tight">
                            {event.title}
                        </DrawerTitle>
                        <DrawerDescription className="text-center text-gray-500">
                            {format(parseISO(event.start_at), "yyyy年M月d日(E)", { locale: ja })}
                        </DrawerDescription>
                    </DrawerHeader>

                    <div className="px-6 pb-6">
                        {Content}
                    </div>

                    <DrawerFooter className="flex-col gap-2">
                        <Button asChild className="w-full">
                            <Link href={`/events/${event.id}`}>詳細ページへ移動</Link>
                        </Button>
                        <DrawerClose asChild>
                            <Button variant="outline" size="lg" className="w-full">閉じる</Button>
                        </DrawerClose>
                    </DrawerFooter>
                </div>
            </DrawerContent>
        </Drawer>
    );
}