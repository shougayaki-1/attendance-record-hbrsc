"use client";

import dynamic from "next/dynamic";

import { useState, useEffect, useTransition } from "react";
import { Plus, CalendarPlus, Bell, Loader2 } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";


import { GlobalData } from "@/types/app";
import { fetchTeamResources } from "@/actions/common-actions";

const CreateEventForm = dynamic(() => import("@/components/create-event-form").then((mod) => mod.CreateEventForm), { ssr: false, loading: () => <p role="status" className="text-sm">フォームを読み込み中…</p> });

const CreateInfoForm = dynamic(() => import("@/components/create-info-form").then((mod) => mod.CreateInfoForm), { ssr: false, loading: () => <p role="status" className="text-sm">フォームを読み込み中…</p> });

type Props = {
    teams: GlobalData['teams'];
};

export function MobileCreateFab({ teams }: Props) {
    const [openEvent, setOpenEvent] = useState(false);
    const [openInfo, setOpenInfo] = useState(false);

    const [isPending, startTransition] = useTransition();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [resources, setResources] = useState<any>({
        groups: [], eventTemplates: [], locationTemplates: [], descTemplates: [], announcementTemplates: []
    });
    const [isLoaded, setIsLoaded] = useState(false);

    // いずれかのダイアログが開いたらデータを取得
    const anyOpen = openEvent || openInfo;

    useEffect(() => {
        if (anyOpen && !isLoaded && teams.length > 0) {
            startTransition(async () => {
                const teamIds = teams.map(t => t.id);
                const res = await fetchTeamResources(teamIds);
                if (res) {
                    setResources(res);
                    setIsLoaded(true);
                }
            });
        }
    }, [anyOpen, isLoaded, teams]);

    if (!teams || teams.length === 0) return null;

    return (
        <>
            {/* md未満で表示 (768px未満) */}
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
                        {isPending || !isLoaded ? (
                            <div className="flex justify-center py-10">
                                <Loader2 className="animate-spin text-primary h-8 w-8" />
                            </div>
                        ) : (
                            <CreateEventForm
                                teams={teams}
                                groups={resources.groups}
                                eventTemplates={resources.eventTemplates}
                                locationTemplates={resources.locationTemplates}
                                descTemplates={resources.descTemplates}
                                onSuccess={() => setOpenEvent(false)}
                            />
                        )}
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
                    {isPending || !isLoaded ? (
                        <div className="flex justify-center py-10">
                            <Loader2 className="animate-spin text-primary h-8 w-8" />
                        </div>
                    ) : (
                        <CreateInfoForm
                            teams={teams}
                            groups={resources.groups}
                            announcementTemplates={resources.announcementTemplates}
                            onSuccess={() => setOpenInfo(false)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}