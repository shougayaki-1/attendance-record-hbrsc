'use client';
import Link from 'next/link';
import { useState } from 'react';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { type Role, hasRole } from '@/lib/permissions';
import { useTeamNavigationData } from '@/features/attendance-navigation/team-context';
import { isStaffRole, teamDestination } from '@/features/attendance-navigation/navigation';
export function TeamNav({ teamId, role, }: {teamId:string;role:Role}) {
  const data=useTeamNavigationData();
  const teams=(data?.teams??[]).filter(t=>isStaffRole(data?.userRolesMap[t.id])).map(t=>({id:t.id,name:t.name,role:data?.userRolesMap[t.id]}));
  const pathname=usePathname(); const search=useSearchParams(); const router=useRouter();
  const links=[{key:'dashboard',label:'チーム概要',show:true},{key:'schedule',label:'予定',show:true},{key:'members',label:'名簿',show:hasRole(role,'admin')},{key:'stats',label:'分析',show:hasRole(role,'manager')},{key:'settings',label:'チーム設定',show:hasRole(role,'admin')}];
  const query=new URLSearchParams(search.toString());
  const [message,setMessage]=useState('');
  return <div className="flex flex-wrap items-center gap-2 px-4 md:px-6">
    {teams.length>1&&teams.some(t=>t.id===teamId)&&<label className="flex items-center gap-2 text-sm">チーム<select className="min-h-11 max-w-full rounded-md border px-2" value={teamId} onChange={e=>{const team=teams.find(t=>t.id===e.target.value);if(team){const next=teamDestination(team.id,pathname,team.role,query); const current=pathname.split('/').pop(); const nextSection=next.split('?')[0]?.split('/').pop(); if(current!==nextSection){setMessage('そのチームでは同じ管理画面を利用できません。チーム概要から選択してください。');return;}setMessage('');router.push(next);}}}>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
    {message&&<p role="status" className="text-sm text-slate-600">{message}</p>}
    <nav aria-label="チーム内の操作" className="flex flex-wrap gap-1">{links.filter(l=>l.show).map(l=>{const href=`/teams/${teamId}/${l.key}`; const active=pathname===href;return <Link key={l.key} href={href} aria-current={active?'page':undefined} className={cn('min-h-11 content-center px-3 py-2 text-sm border-b-2',active?'border-primary text-primary font-medium':'border-transparent text-slate-700 hover:bg-slate-50')}>{l.label}</Link>})}</nav>
  </div>;
}
