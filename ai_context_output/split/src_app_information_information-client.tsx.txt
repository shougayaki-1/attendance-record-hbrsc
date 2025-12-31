"use client";

import { useState } from "react";
import { format, isSameDay, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, List, Bell } from "lucide-react";
import { AnnouncementCard } from "@/components/announcement-card";

type AnnouncementType = {
  id: string;
  title: string;
  content: string;
  importance: string;
  created_at: string;
  team_id: string;
  teams: { name: string };
  announcement_reads: { user_id: string }[];
};

type Props = {
  announcements: AnnouncementType[];
  teams: { id: string; name: string }[];
  currentUserId: string;
};
export function InformationClient({ announcements, teams, currentUserId }: any) {
  // ... (Stateロジックは既存のまま) ...
  const [filterTeamId, setFilterTeamId] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

  const filteredList = announcements.filter((info: any) => {
    if (filterTeamId === "all") return true;
    return info.team_id === filterTeamId;
  });
  const activeDays = filteredList.map((info: any) => parseISO(info.created_at));
  const selectedDayList = filteredList.filter((info: any) => {
    if (!selectedDate) return false;
    return isSameDay(parseISO(info.created_at), selectedDate);
  });

  return (
    <div className="space-y-6">
      {/* コントロールバー */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-100 shadow-soft sticky top-0 z-10">
        <div className="w-full sm:w-[200px]">
          <Select value={filterTeamId} onValueChange={setFilterTeamId}>
            <SelectTrigger className="rounded-xl border-slate-200"><SelectValue placeholder="全てのチーム" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全てのチーム</SelectItem>
              {teams.map((team: any) => (
                <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Tabs value={viewMode} onValueChange={(v: string) => setViewMode(v as "list" | "calendar")}>
          <TabsList className="bg-slate-100 rounded-xl">
            <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2"><List className="h-4 w-4" /> <span className="hidden sm:inline">リスト</span></TabsTrigger>
            <TabsTrigger value="calendar" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2"><CalendarDays className="h-4 w-4" /> <span className="hidden sm:inline">カレンダー</span></TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {viewMode === "list" ? (
        <div className="space-y-4">
          {filteredList.length > 0 ? (
            filteredList.map((info: any) => (
              <AnnouncementCard key={info.id} announcement={info} currentUserId={currentUserId} />
            ))
          ) : (
            <div className="p-10 text-center bg-white rounded-2xl border-2 border-dashed border-slate-200 text-slate-400">
              <Bell className="h-10 w-10 mx-auto mb-2 opacity-20" />
              お知らせはありません
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-soft flex justify-center h-fit">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              locale={ja}
              className="rounded-xl"
              modifiers={{ hasEvent: activeDays }}
              modifiersClassNames={{ hasEvent: "font-bold text-primary underline decoration-primary underline-offset-4" }}
            />
          </div>
          <div className="space-y-4">
            <h3 className="font-bold text-lg border-b pb-2 text-slate-700">
              {selectedDate ? format(selectedDate, "M月d日 (E)", { locale: ja }) : "日付を選択"} のお知らせ
            </h3>
            {selectedDayList.length > 0 ? (
              <div className="space-y-4">
                {selectedDayList.map((info: any) => (
                  <AnnouncementCard key={info.id} announcement={info} currentUserId={currentUserId} />
                ))}
              </div>
            ) : (
              <p className="text-slate-400 text-sm py-4">この日のお知らせはありません。</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}