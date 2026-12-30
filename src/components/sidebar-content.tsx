'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { LayoutDashboard, CalendarDays, Bell, Users, Settings2, User, LogOut, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { signOut } from '@/actions/auth-actions';
import type { GlobalData, Team, UserPermissions } from '@/types/app';
import { currentDestination, destinations, isStaffRole, teamIdFromPath } from '@/features/attendance-navigation/navigation';

export type NavigationProps = { email:string; permissions:UserPermissions; unreadCount?:number; teams?:Pick<Team,'id'|'name'|'logo_url'>[]; globalData:GlobalData; onNavClick?:()=>void };
const icons = {home:LayoutDashboard, events:CalendarDays, information:Bell, family:Users, management:Settings2};
export function NavLinks({globalData, teams=[], unreadCount=0, onNavClick, mobile=false}: NavigationProps & {mobile?:boolean}) {
  const path=usePathname(); const search=useSearchParams();
  const query=new URLSearchParams(search.toString());
  const active=currentDestination(path,query);
  const staff=teams.filter(t=>isStaffRole(globalData.userRolesMap[t.id]));
  const current=staff.find(t=>t.id===teamIdFromPath(path));
  const managementHref=current ? `/teams/${current.id}/dashboard` : staff.length === 1 ? `/teams/${staff[0]!.id}/dashboard` : '/teams';
  const nav=[...destinations, ...(staff.length>0 ? [{key:'management' as const,label:'管理',href:managementHref}] : [])];
  return <nav aria-label="主なナビゲーション" className={mobile ? 'flex min-h-16 items-stretch justify-around' : 'space-y-1'}>{nav.map(item=>{
    const Icon=icons[item.key]; return <Link key={item.key} href={item.href} onClick={onNavClick} aria-current={active===item.key?'page':undefined} className={cn(mobile ? 'flex flex-1 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs' : 'flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium', active===item.key?'bg-primary-light text-primary font-semibold':'text-slate-700 hover:bg-slate-100')}><Icon className="size-5 shrink-0" aria-hidden/><span className="text-center">{item.label}</span>{item.key==='information'&&unreadCount>0&&<span className={cn('rounded bg-slate-100 px-1.5 text-xs text-slate-700',mobile&&'sr-only')}>{unreadCount>99?'99+':unreadCount}<span className="sr-only">件未読</span></span>}</Link>;
  })}</nav>;
}
export function SidebarContent(props:NavigationProps) {
  const {email,globalData,onNavClick}=props;
  return <div className="flex h-full min-h-0 flex-col bg-white">
    <Link href="/" onClick={onNavClick} className="px-5 py-5 text-xl font-semibold tracking-tight">Attendance</Link>
    <div className="flex-1 overflow-y-auto px-3 py-2"><NavLinks {...props}/></div>
    <div className="space-y-1 border-t p-3">
      <Link className="flex min-h-11 items-center gap-2 rounded-md px-2 py-2 hover:bg-slate-100 text-sm" href="/teams/create" onClick={onNavClick}><Plus className="size-4" aria-hidden/>チームを作成</Link>
      <Link className="flex min-h-11 items-center gap-2 rounded-md px-2 py-2 hover:bg-slate-100 text-sm" href="/settings" onClick={onNavClick}><User className="size-5 shrink-0" aria-hidden/><span className="min-w-0"><span className="block truncate text-xs font-medium text-slate-600">{globalData.userName||email}</span><span>自分の設定</span></span></Link>
      <button onClick={()=>signOut()} type="button" className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-slate-700 hover:bg-slate-100"><LogOut className="size-4" aria-hidden/>ログアウト</button>
    </div>
  </div>;
}
