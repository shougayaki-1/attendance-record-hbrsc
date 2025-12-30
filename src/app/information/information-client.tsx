"use client";

import { useState } from "react";
import { format, isSameDay, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

export function InformationClient({ announcements, teams, currentUserId }: Props) {
  const [filterTeamId, setFilterTeamId] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

  // 1. チームでフィルタリング
  const filteredList = announcements.filter((info) => {
    if (filterTeamId === "all") return true;
    return info.team_id === filterTeamId;
  });

  // 2. カレンダー表示用に「お知らせがある日」の配列を作成 (created_atを使用)
  const activeDays = filteredList.map((info) => parseISO(info.created_at));

  // 3. カレンダーで選択された日のお知らせ
  const selectedDayList = filteredList.filter((info) => {
    if (!selectedDate) return false;
    return isSameDay(parseISO(info.created_at), selectedDate);
  });

  return (
    <div className="space-y-6">
      {/* --- コントロールバー --- */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-lg border shadow-sm sticky top-0 z-10">
        
        {/* チームフィルター */}
        <div className="w-full sm:w-[200px]">
          <Select value={filterTeamId} onValueChange={setFilterTeamId}>
            <SelectTrigger>
              <SelectValue placeholder="全てのチーム" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全てのチーム</SelectItem>
              {teams.map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  {team.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 表示切り替え */}
        <Tabs value={viewMode} onValueChange={(v: string) => setViewMode(v as "list" | "calendar")}>
          <TabsList>
            <TabsTrigger value="list" className="flex items-center gap-2">
              <List className="h-4 w-4" /> <span className="hidden sm:inline">リスト</span>
            </TabsTrigger>
            <TabsTrigger value="calendar" className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4" /> <span className="hidden sm:inline">カレンダー</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* --- メインコンテンツ --- */}
      
      {viewMode === "list" ? (
        // === リスト表示 ===
        <div className="space-y-4">
          {filteredList.length > 0 ? (
            filteredList.map((info) => (
              <AnnouncementCard 
                key={info.id} 
                announcement={info} 
                currentUserId={currentUserId} 
              />
            ))
          ) : (
            <div className="p-10 text-center bg-slate-50 border border-dashed rounded-lg text-slate-400">
              <Bell className="h-10 w-10 mx-auto mb-2 opacity-20" />
              お知らせはありません
            </div>
          )}
        </div>
      ) : (
        // === カレンダー表示 ===
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* カレンダー本体 */}
          <div className="bg-white p-4 rounded-lg border shadow-sm flex justify-center h-fit">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              locale={ja}
              className="rounded-md border"
              modifiers={{ hasEvent: activeDays }}
              modifiersClassNames={{
                hasEvent: "font-bold text-orange-500 underline decoration-orange-300 underline-offset-4"
              }}
            />
          </div>

          {/* 選択した日のお知らせリスト */}
          <div className="space-y-4">
            <h3 className="font-bold text-lg border-b pb-2 text-gray-700">
              {selectedDate ? format(selectedDate, "M月d日 (E)", { locale: ja }) : "日付を選択"} のお知らせ
            </h3>
            
            {selectedDayList.length > 0 ? (
              <div className="space-y-4">
                {selectedDayList.map((info) => (
                  <AnnouncementCard 
                    key={info.id} 
                    announcement={info} 
                    currentUserId={currentUserId} 
                  />
                ))}
              </div>
            ) : (
              <p className="text-gray-400 text-sm py-4">
                この日のお知らせはありません。
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}