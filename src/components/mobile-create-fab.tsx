"use client";

import { useState } from "react";
import { Plus, CalendarPlus, Bell } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CreateEventForm } from "@/components/create-event-form";
import { CreateInfoForm } from "@/components/create-info-form";
import { GlobalData } from "@/types/app";

type Props = {
    teams: GlobalData['teams'];
    groups: GlobalData['groups'];
    eventTemplates: GlobalData['eventTemplates'];
    locationTemplates: GlobalData['locationTemplates'];
    descTemplates: GlobalData['descTemplates'];
    announcementTemplates: GlobalData['announcementTemplates'];
};

export function MobileCreateFab({ teams, groups, eventTemplates, locationTemplates, descTemplates, announcementTemplates }: Props) {
    const [openEvent, setOpenEvent] = useState(false);
    const [openInfo, setOpenInfo] = useState(false);

    if (!teams || teams.length === 0) return null;

    return (
        <>
            <div className="md:hidden fixed bottom-24 right-4 z-50">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button className="h-14 w-14 rounded-full bg-[#2255CC] hover:bg-[#1a44a5] shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95">
                            <Plus className="h-8 w-8 text-white" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" side="top" className="mb-2 w-48 rounded-xl p-2">
                        <DropdownMenuItem onClick={() => setOpenEvent(true)} className="gap-3 p-3 cursor-pointer rounded-lg text-slate-700 font-bold">
                            <div className="p-1.5 bg-blue-50 rounded-md text-primary"><CalendarPlus className="h-5 w-5" /></div>
                            イベント作成
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setOpenInfo(true)} className="gap-3 p-3 cursor-pointer rounded-lg text-slate-700 font-bold">
                            <div className="p-1.5 bg-orange-50 rounded-md text-orange-500"><Bell className="h-5 w-5" /></div>
                            お知らせ配信
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <Dialog open={openEvent} onOpenChange={setOpenEvent}>
                <DialogContent className="sm:max-w-2xl w-full max-w-[95vw] max-h-[90vh] overflow-y-auto p-0 gap-0 rounded-2xl">
                    <DialogHeader className="p-6 pb-2 border-b">
                        <DialogTitle>イベント作成</DialogTitle>
                        <DialogDescription>
                            新しいイベントの予定を作成します。
                        </DialogDescription>
                    </DialogHeader>
                    <div className="p-6">
                        <CreateEventForm
                            teams={teams}
                            groups={groups}
                            eventTemplates={eventTemplates}
                            locationTemplates={locationTemplates}
                            descTemplates={descTemplates}
                            onSuccess={() => setOpenEvent(false)} // ★この行が重要です
                        />
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={openInfo} onOpenChange={setOpenInfo}>
                <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto p-6">
                    <DialogHeader className="pb-4 border-b mb-4">
                        <DialogTitle>お知らせ配信</DialogTitle>
                        <DialogDescription>
                            チームメンバーへのお知らせを作成・配信します。
                        </DialogDescription>
                    </DialogHeader>
                    <CreateInfoForm
                        teams={teams}
                        groups={groups}
                        announcementTemplates={announcementTemplates}
                        onSuccess={() => setOpenInfo(false)} // お知らせフォームにも適用
                    />
                </DialogContent>
            </Dialog>
        </>
    );
}