import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getLayoutData } from '@/lib/fetchers';
export default async function TeamsPage(){
  const data=await getLayoutData();
  if(!data) redirect('/login');
  const teams=data.globalData.teams;
  return <div className="mx-auto max-w-3xl px-4 py-6 md:p-8"><div className="mb-5 flex items-center justify-between gap-3"><h1 className="text-2xl font-semibold">参加チーム</h1><Link href="/teams/create" className="min-h-11 content-center text-sm text-primary underline-offset-4 hover:underline">チームを作成</Link></div><div className="divide-y rounded-lg border bg-white">{teams.length?teams.map(t=><Link key={t.id} href={`/teams/${t.id}/dashboard`} className="block min-h-12 px-4 py-3 text-base hover:bg-slate-50">{t.name}</Link>):<p className="p-4 text-slate-600">参加しているチームはありません。</p>}</div></div>;
}
