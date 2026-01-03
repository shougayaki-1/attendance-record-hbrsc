"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";
import { CreateInfoForm } from "@/components/create-info-form";
import { GlobalData } from "@/types/app";

type Props = {
    teams: GlobalData['teams'];
    groups: GlobalData['groups'];
    announcementTemplates?: GlobalData['announcementTemplates'];
};

export function GlobalCreateInfoDialog({ teams, groups, announcementTemplates = [] }: Props) {
    const [open, setOpen] = useState(false);
    const params = useParams();
    const contextTeamId = params?.id as string;
    const formKey = open ? `info-open-${contextTeamId || 'default'}` : "closed";

    if (teams.length === 0) return null;

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="w-full gap-2 border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-primary h-12 rounded-xl text-base font-bold transition-all">
                    <Bell className="h-5 w-5" />
                    お知らせ配信
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto p-6">
                <DialogHeader className="pb-4 border-b mb-4">
                    <DialogTitle className="flex items-center gap-2 text-xl">
                        <div className="p-2 bg-slate-100 rounded-lg text-slate-600">
                            <Bell className="h-5 w-5" />
                        </div>
                        お知らせを配信
                    </DialogTitle>
                    <DialogDescription className="text-sm text-slate-500 pl-1">
                        チームメンバーへのお知らせを作成・配信します。
                    </DialogDescription>
                </DialogHeader>

                <CreateInfoForm
                    key={formKey}
                    teams={teams}
                    groups={groups}
                    defaultTeamId={contextTeamId}
                    announcementTemplates={announcementTemplates}
                    onSuccess={() => setOpen(false)} // ★追加: 作成時にダイアログを閉じる
                />
            </DialogContent>
        </Dialog>
    );
}