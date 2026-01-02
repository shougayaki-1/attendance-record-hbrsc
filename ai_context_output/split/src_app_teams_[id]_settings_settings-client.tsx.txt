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
        <div className="max-w-4xl mx-auto pb-24 space-y-6 text-left">
            <div className="bg-white p-2 rounded-2xl border shadow-sm sticky top-0 z-10 overflow-x-auto no-scrollbar">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full min-w-[350px]">
                    <TabsList className="grid grid-cols-5 h-12 bg-transparent p-0 w-full">
                        <TabsTrigger value="general" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><SettingsIcon className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">基本</span></TabsTrigger>
                        <TabsTrigger value="event-tpl" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><CalendarClock className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">イベント</span></TabsTrigger>
                        <TabsTrigger value="locations" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><MapPin className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">場所</span></TabsTrigger>
                        <TabsTrigger value="templates" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><FileText className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">定型文</span></TabsTrigger>
                        <TabsTrigger value="info-tpl" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><Bell className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">通知</span></TabsTrigger>
                    </TabsList>
                </Tabs>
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
                        { name: "start_time", label: "開始時間", type: "time" },
                        { name: "end_time", label: "終了時間", type: "time" },
                        { name: "location", label: "場所" }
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
        </div>
    );
}