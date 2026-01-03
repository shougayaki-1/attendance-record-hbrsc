"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Plus, CalendarPlus } from "lucide-react";
import { CreateEventForm } from "@/components/create-event-form";
import { GlobalData } from "@/types/app";

type Props = {
  teams: GlobalData['teams'];
  groups: GlobalData['groups'];
  eventTemplates: GlobalData['eventTemplates'];
  locationTemplates: GlobalData['locationTemplates'];
  descTemplates: GlobalData['descTemplates'];
};

export function GlobalCreateEventDialog({ teams, groups, eventTemplates, locationTemplates, descTemplates }: Props) {
  const [open, setOpen] = useState(false);
  const params = useParams();
  const contextTeamId = params?.id as string;
  const formKey = open ? `open-${contextTeamId || 'default'}` : "closed";

  if (teams.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full gap-2 bg-primary hover:bg-primary/90 text-white shadow-soft h-12 rounded-xl text-base font-bold transition-all hover:scale-[1.02] active:scale-[0.98]">
          <Plus className="h-5 w-5" strokeWidth={3} />
          イベント作成
        </Button>
      </DialogTrigger>
      {/* スマホ対応のため幅調整クラスを追加 */}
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
          <CreateEventForm
            key={formKey}
            teams={contextTeamId ? [...teams.filter(t => t.id === contextTeamId), ...teams.filter(t => t.id !== contextTeamId)] : teams}
            groups={groups}
            eventTemplates={eventTemplates}
            locationTemplates={locationTemplates}
            descTemplates={descTemplates}
            onSuccess={() => setOpen(false)} // ★修正: 作成ボタン押下時にダイアログを閉じる
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}