"use client";
import Link from "next/link";
import { usePathname,useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { formatJst } from "@/lib/date-utils";
import type { AnnouncementWithTeam } from "@/types/app";
import { detailHref } from "@/features/attendance-navigation/navigation";
export function AnnouncementCard({announcement:info,currentUserId}:{announcement:AnnouncementWithTeam;currentUserId:string}) {
  const path=usePathname();const search=useSearchParams();
  const read=info.announcement_reads?.some(r=>r.user_id===currentUserId);
  const date=info.scheduled_at||info.created_at;
  const scheduled=Boolean(date&&new Date(date)>new Date());
  const state=info.id.startsWith('temp-')?'作成中':scheduled?'予約済み':read?'':'未読';
  const content=<><div className="min-w-0 space-y-1"><div className="text-sm text-slate-600">{formatJst(date,'M/d HH:mm')}{info.teams?.name&&` · ${info.teams.name}`}</div><div className="break-words font-medium">{info.importance==='high'&&<span className="mr-2 text-sm font-medium">重要</span>}{info.title}</div></div><div className="flex shrink-0 items-center gap-2 text-sm text-slate-600">{state}<ChevronRight className="size-4" aria-hidden/></div></>;
  const cls="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b py-3 px-3 last:border-b-0 hover:bg-slate-50";
  return info.id.startsWith('temp-')?<div className={cls}>{content}</div>:<Link href={detailHref(info.id,'/information',path,new URLSearchParams(search.toString()))} className={cls} prefetch={false}>{content}</Link>;
}
