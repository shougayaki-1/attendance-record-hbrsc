"use client";

import { useState, useEffect, useMemo } from "react";
import { format, isSameDay, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, List, Bell } from "lucide-react";
import { AnnouncementCard } from "@/components/announcement-card";
import { AnnouncementWithTeam } from "@/types/app";

type Props = {
  announcements: AnnouncementWithTeam[];
  teams: { id: string; name: string }[];
  currentUserId: string;
};

export function InformationClient({ announcements, teams, currentUserId }: Props) {
  const [filterTeamId, setFilterTeamId] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

  // --- Optimistic UI ---
  const [optimisticList, setOptimisticList] = useState<AnnouncementWithTeam[]>([]);

  useEffect(() => {
    // リスナー登録
    const handleAdd = (e: CustomEvent<AnnouncementWithTeam>) => {
      setOptimisticList((prev) => [e.detail, ...prev]);
    };
    const handleRemove = (e: CustomEvent<string>) => {
      setOptimisticList((prev) => prev.filter(item => item.id !== e.detail));
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    window.addEventListener('OPTIMISTIC_INFO_ADD' as any, handleAdd as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    window.addEventListener('OPTIMISTIC_INFO_REMOVE' as any, handleRemove as any);

    return () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      window.removeEventListener('OPTIMISTIC_INFO_ADD' as any, handleAdd as any);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      window.removeEventListener('OPTIMISTIC_INFO_REMOVE' as any, handleRemove as any);
    };
  }, []);

  useEffect(() => {
    // データ更新時にリセット
    setOptimisticList((prev) => {
      if (prev.length === 0) return prev;
      return [];
    });
  }, [announcements]);

  const mergedList = useMemo(() => {
    return [...optimisticList, ...announcements];
  }, [announcements, optimisticList]);
  // --------------------

  const filteredList = mergedList.filter((info) => {
    if (filterTeamId === "all") return true;
    return info.team_id === filterTeamId;
  });

  const activeDays = filteredList.map((info) => parseISO(info.created_at || new Date().toISOString()));

  const selectedDayList = filteredList.filter((info) => {
    if (!selectedDate || !info.created_at) return false;
    return isSameDay(parseISO(info.created_at), selectedDate);
  });

  return (
    <div className="space-y-6 pb-20 w-full overflow-x-hidden">
      {/* flex-wrap で折り返しを許可し、モバイルでのレイアウト崩れを防ぐ */}
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white p-4 rounded-2xl border border-slate-100 shadow-soft sticky top-0 z-10 w-full">
        <div className="w-full sm:w-[200px]">
          <Select value={filterTeamId} onValueChange={setFilterTeamId}>
            <SelectTrigger className="rounded-xl border-slate-200 w-full"><SelectValue placeholder="全てのチーム" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全てのチーム</SelectItem>
              {teams.map((team) => (
                <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Tabs value={viewMode} onValueChange={(v: string) => setViewMode(v as "list" | "calendar")} className="w-full sm:w-auto">
          <TabsList className="bg-slate-100 rounded-xl w-full sm:w-auto grid grid-cols-2 sm:flex">
            <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2 justify-center">
              <List className="h-4 w-4" /> <span className="">リスト</span>
            </TabsTrigger>
            <TabsTrigger value="calendar" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2 justify-center">
              <CalendarDays className="h-4 w-4" /> <span className="">カレンダー</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {viewMode === "list" ? (
        <div className="space-y-4">
          {filteredList.length > 0 ? (
            filteredList.map((info) => (
              <div key={info.id} className={info.id.startsWith("temp-") ? "opacity-70 pointer-events-none" : ""}>
                <AnnouncementCard announcement={info} currentUserId={currentUserId} />
              </div>
            ))
          ) : (
            <div className="p-10 text-center bg-white rounded-2xl border-2 border-dashed border-slate-200 text-slate-400">
              <Bell className="h-10 w-10 mx-auto mb-2 opacity-20" />
              お知らせはありません
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-soft flex justify-center h-fit w-full overflow-hidden">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              locale={ja}
              className="rounded-xl w-full"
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
                {selectedDayList.map((info) => (
                  <div key={info.id} className={info.id.startsWith("temp-") ? "opacity-70 pointer-events-none" : ""}>
                    <AnnouncementCard announcement={info} currentUserId={currentUserId} />
                  </div>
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