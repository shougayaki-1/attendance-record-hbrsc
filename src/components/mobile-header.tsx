'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { User, ChevronLeft } from 'lucide-react';
import { currentDestination, detailReturn, destinations } from '@/features/attendance-navigation/navigation';
import type { NavigationProps } from './sidebar-content';
export function MobileHeader({globalData}:NavigationProps) {
  const pathname=usePathname(); const search=useSearchParams();
  const query=new URLSearchParams(search.toString());
  const destination=currentDestination(pathname,query);
  const isDetail=/^\/(events|information)\/[^/]+$/.test(pathname);
  const back=isDetail?detailReturn(query,pathname.startsWith('/events')?'/events':'/information'):null;
  const title=destination==='account'?'自分の設定':destination==='management'?'管理':destinations.find(x=>x.key===destination)?.label;
  return <header className="sticky top-0 z-40 flex min-h-14 items-center justify-between gap-2 border-b bg-white px-3 pt-[env(safe-area-inset-top)] lg:hidden">
    {back ? <Link href={back} className="flex min-h-11 items-center gap-1 text-sm" aria-label={`${title}の一覧に戻る`}><ChevronLeft className="size-5" aria-hidden/>{title}</Link> : <span className="font-semibold">Attendance</span>}
    <Link href="/settings" aria-label="自分の設定" className="inline-flex min-h-11 min-w-11 items-center justify-center text-slate-700"><User className="size-5" aria-hidden/><span className="sr-only">{globalData.userName}</span></Link>
  </header>;
}
