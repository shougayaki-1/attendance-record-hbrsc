"use client";

import dynamic from "next/dynamic";

import { useState, useEffect, useTransition } from "react";
import { useParams } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Bell, Loader2 } from "lucide-react";

import { GlobalData } from "@/types/app";
import { fetchTeamResources } from "@/actions/common-actions";

const CreateInfoForm = dynamic(() => import("@/components/create-info-form").then((mod) => mod.CreateInfoForm), { ssr: false, loading: () => <p role="status" className="text-sm">フォームを読み込み中…</p> });

type Props = {
    teams: GlobalData['teams'];
    autoOpen?: boolean;
    onClosed?: () => void;
};

export function GlobalCreateInfoDialog({ teams, autoOpen=false, onClosed }: Props) {
    const [open, setOpen] = useState(autoOpen);
    const params = useParams();
    const contextTeamId = params?.id as string;
    const formKey = open ? `info-open-${contextTeamId || 'default'}` : "closed";

    const [isPending, startTransition] = useTransition();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [resources, setResources] = useState<any>({
        groups: [], announcementTemplates: []
    });
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        if (open && !isLoaded && teams.length > 0) {
            startTransition(async () => {
                const teamIds = teams.map(t => t.id);
                const res = await fetchTeamResources(teamIds);
                if (res) {
                    setResources(res);
                    setIsLoaded(true);
                }
            });
        }
    }, [open, isLoaded, teams]);

    if (teams.length === 0) return null;

    return (
        <Dialog open={open} onOpenChange={(next)=>{if(!next && autoOpen && !window.confirm("編集を終了しますか？ 保存していない入力は破棄されます。")) return; setOpen(next); if(!next) onClosed?.();}}>
            {!autoOpen && <DialogTrigger asChild>
                <Button variant="outline" className="w-full gap-2 border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-primary h-12 rounded-xl text-base font-bold transition-all">
                    <Bell className="h-5 w-5" />
                    お知らせ配信
                </Button>
            </DialogTrigger>}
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

                {isPending || !isLoaded ? (
                    <div className="flex justify-center py-10">
                        <Loader2 className="animate-spin text-primary h-8 w-8" />
                    </div>
                ) : (
                    <CreateInfoForm
                        key={formKey}
                        teams={teams}
                        groups={resources.groups}
                        defaultTeamId={contextTeamId}
                        announcementTemplates={resources.announcementTemplates}
                        onSuccess={() => {setOpen(false); onClosed?.();}}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}