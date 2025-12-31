"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation"; // URLパラメータ取得用
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Plus, CalendarPlus } from "lucide-react";
import { CreateEventForm } from "@/app/manager/events/new/create-event-form";

// 親からデータを受け取る
type Props = {
  teams: any[];
  eventTemplates: any[];
  locationTemplates: any[];
  descTemplates: any[];
};

export function GlobalCreateEventDialog({ teams, eventTemplates, locationTemplates, descTemplates }: Props) {
  const [open, setOpen] = useState(false);
  const params = useParams();
  
  // URLにチームIDが含まれていれば、それを初期値にする
  // (例: /teams/123/dashboard -> "123")
  const contextTeamId = params?.id as string;
  
  // CreateEventFormは内部でstateを持っているので、
  // keyを変えることで、ダイアログが開くたびに(あるいはチームが変わるたびに)リセットさせる
  const formKey = open ? `open-${contextTeamId}` : "closed";

  // チーム管理権限がない場合はボタンを表示しない（簡易制御）
  if (teams.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full gap-2 bg-primary hover:bg-primary/90 text-white shadow-soft h-12 rounded-xl text-base font-bold transition-all hover:scale-[1.02] active:scale-[0.98]">
          <Plus className="h-5 w-5" strokeWidth={3} />
          イベント作成
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto p-0 gap-0">
        <DialogHeader className="p-6 pb-2 border-b">
          <div className="flex items-center gap-2 text-primary">
            <div className="p-2 bg-primary/10 rounded-lg">
              <CalendarPlus className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl">イベントを作成</DialogTitle>
          </div>
        </DialogHeader>
        
        <div className="p-6">
          {/* 
            Smart Context: 
            teams配列の並び順を並び替えて、現在のチームを先頭にする処理を
            CreateEventForm側でやるのは大変なので、
            ここでは「初期選択」のロジックは Form 内部に任せつつ、
            key を使って再マウントさせることで整合性を保ちます。
          */}
          <CreateEventForm 
            key={formKey}
            teams={teams}
            eventTemplates={eventTemplates}
            locationTemplates={locationTemplates}
            descTemplates={descTemplates}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}