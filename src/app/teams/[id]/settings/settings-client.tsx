"use client";

import { useState } from "react";
import { SettingsProps } from "./types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Settings as SettingsIcon, CalendarClock, MapPin, FileText, Bell
} from "lucide-react";
import {
    upsertLocationTemplate, upsertDescriptionTemplate, deleteLocationTemplate,
    deleteDescriptionTemplate, upsertAnnouncementTemplate, deleteAnnouncementTemplate,
    upsertEventTemplate, deleteEventTemplate
} from "@/actions/template-actions";

import { GeneralSettings } from "./general-settings";
import { TemplateTab } from "./template-tab";

export function SettingsClient({
    team, eventTemplates, locationTemplates, descTemplates, announcementTemplates, userRole, staffCandidates
}: SettingsProps) {
    const [activeTab, setActiveTab] = useState("general");

    return (
        <div className="max-w-4xl mx-auto pb-24 text-left">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">

                {/* ★確認: overflow-x-auto で横スクロールを許可 */}
                <div className="bg-white p-2 rounded-2xl border shadow-sm sticky top-0 z-10 overflow-x-auto no-scrollbar">
                    <TabsList className="flex h-12 bg-transparent p-0 w-full min-w-[400px]">
                        <TabsTrigger value="general" className="flex-1 rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white gap-2">
                            <SettingsIcon className="h-4 w-4" /><span className="inline">基本</span>
                        </TabsTrigger>
                        <TabsTrigger value="event-tpl" className="flex-1 rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white gap-2">
                            <CalendarClock className="h-4 w-4" /><span className="inline">イベント</span>
                        </TabsTrigger>
                        <TabsTrigger value="locations" className="flex-1 rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white gap-2">
                            <MapPin className="h-4 w-4" /><span className="inline">場所</span>
                        </TabsTrigger>
                        <TabsTrigger value="templates" className="flex-1 rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white gap-2">
                            <FileText className="h-4 w-4" /><span className="inline">定型文</span>
                        </TabsTrigger>
                        <TabsTrigger value="info-tpl" className="flex-1 rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white gap-2">
                            <Bell className="h-4 w-4" /><span className="inline">通知</span>
                        </TabsTrigger>
                    </TabsList>
                </div>

                <TabsContent value="general">
                    <GeneralSettings team={team} userRole={userRole} staffCandidates={staffCandidates} />
                </TabsContent>

                <TabsContent value="event-tpl">
                    <TemplateTab
                        teamId={team.id}
                        items={eventTemplates}
                        icon={CalendarClock}
                        title="イベント雛形"
                        itemTitleKey="name"
                        itemSubtitleKey="title"
                        onSave={upsertEventTemplate}
                        onDelete={deleteEventTemplate}
                        fields={[
                            { name: "name", label: "管理名 (例: 通常練習)", required: true },
                            { name: "title", label: "イベント名 (例: 練習)", required: true },
                            {
                                name: "target_weekday",
                                label: "デフォルト曜日（適用時に直近の日付を自動計算）",
                                type: "select",
                                placeholder: "指定なし",
                                options: [
                                    { label: "指定なし", value: "-1" },
                                    { label: "月曜日", value: "1" },
                                    { label: "火曜日", value: "2" },
                                    { label: "水曜日", value: "3" },
                                    { label: "木曜日", value: "4" },
                                    { label: "金曜日", value: "5" },
                                    { label: "土曜日", value: "6" },
                                    { label: "日曜日", value: "0" },
                                ]
                            },
                            { name: "start_time", label: "開始時間", type: "time" },
                            { name: "end_time", label: "終了時間", type: "time" },
                            {
                                name: "location",
                                label: "場所",
                                assistType: "location",
                                assistData: locationTemplates.map(l => ({ label: l.name, value: l.name }))
                            },
                            {
                                name: "description",
                                label: "詳細・持ち物",
                                type: "textarea",
                                placeholder: "テンプレート適用時に自動入力されます",
                                assistType: "description",
                                assistData: descTemplates.map(d => ({ label: d.title, value: d.content }))
                            }
                        ]}
                    />
                </TabsContent>

                <TabsContent value="locations">
                    <TemplateTab
                        teamId={team.id}
                        items={locationTemplates}
                        icon={MapPin}
                        title="場所"
                        itemTitleKey="name"
                        itemSubtitleKey="url"
                        onSave={upsertLocationTemplate}
                        onDelete={deleteLocationTemplate}
                        fields={[
                            { name: "name", label: "場所名", required: true },
                            { name: "url", label: "地図URL (Google Mapsなど)" }
                        ]}
                    />
                </TabsContent>

                <TabsContent value="templates">
                    <TemplateTab
                        teamId={team.id}
                        items={descTemplates}
                        icon={FileText}
                        title="詳細定型文"
                        itemTitleKey="title"
                        itemSubtitleKey="content"
                        onSave={upsertDescriptionTemplate}
                        onDelete={deleteDescriptionTemplate}
                        fields={[
                            { name: "title", label: "タイトル (例: 雨天時対応)", required: true },
                            { name: "content", label: "内容", type: "textarea", required: true }
                        ]}
                    />
                </TabsContent>

                <TabsContent value="info-tpl">
                    <TemplateTab
                        teamId={team.id}
                        items={announcementTemplates}
                        icon={Bell}
                        title="お知らせ雛形"
                        itemTitleKey="title"
                        itemSubtitleKey="content"
                        onSave={upsertAnnouncementTemplate}
                        onDelete={deleteAnnouncementTemplate}
                        fields={[
                            { name: "title", label: "タイトル", required: true },
                            { name: "content", label: "本文", type: "textarea", required: true }
                        ]}
                    />
                </TabsContent>
            </Tabs>
        </div>
    );
}