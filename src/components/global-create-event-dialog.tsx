"use client";

import dynamic from "next/dynamic";

import { useState, useEffect, useTransition } from "react";
import { useParams } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Plus, CalendarPlus, Loader2 } from "lucide-react";

import { GlobalData } from "@/types/app";
import { fetchTeamResources } from "@/actions/common-actions";

const CreateEventForm = dynamic(() => import("@/components/create-event-form").then((mod) => mod.CreateEventForm), { ssr: false, loading: () => <p role="status" className="text-sm">フォームを読み込み中…</p> });

type Props = {
  teams: GlobalData['teams'];
    autoOpen?: boolean;
    onClosed?: () => void;
};

export function GlobalCreateEventDialog({ teams, autoOpen=false, onClosed }: Props) {
  const [open, setOpen] = useState(autoOpen);
  const params = useParams();
  const contextTeamId = params?.id as string;
  const formKey = open ? `open-${contextTeamId || 'default'}` : "closed";

  const [isPending, startTransition] = useTransition();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [resources, setResources] = useState<any>({
    groups: [], eventTemplates: [], locationTemplates: [], descTemplates: []
  });
  const [isLoaded, setIsLoaded] = useState(false);

  // ダイアログが開かれたらデータを取得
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
        <Button className="w-full gap-2 bg-primary hover:bg-primary/90 text-white shadow-soft h-12 rounded-xl text-base font-bold transition-all hover:scale-[1.02] active:scale-[0.98]">
          <Plus className="h-5 w-5" strokeWidth={3} />
          イベント作成
        </Button>
      </DialogTrigger>}
      <DialogContent className="sm:max-w-2xl w-full max-w-[95vw] max-h-[90vh] overflow-y-auto p-0 gap-0 rounded-2xl">
        <DialogHeader className="p-6 pb-2 border-b">
          <div className="flex items-center gap-2 text-primary">
            <div className="p-2 bg-primary/10 rounded-lg">
              <CalendarPlus className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl">イベントを作成</DialogTitle>
          </div>
          <DialogDescription className="text-sm text-slate-500 pl-1">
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
              key={formKey}
              teams={contextTeamId ? [...teams.filter(t => t.id === contextTeamId), ...teams.filter(t => t.id !== contextTeamId)] : teams}
              groups={resources.groups}
              eventTemplates={resources.eventTemplates}
              locationTemplates={resources.locationTemplates}
              descTemplates={resources.descTemplates}
              onSuccess={() => {setOpen(false); onClosed?.();}}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}