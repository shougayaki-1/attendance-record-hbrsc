'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { detailReturn } from './navigation';
export function ListBackLink({ kind }: {kind: '/events' | '/information'}) {
  const search = useSearchParams();
  return <Link href={detailReturn(new URLSearchParams(search.toString()),kind)} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-slate-700 hover:underline"><ChevronLeft className="size-4" aria-hidden />{kind === '/events' ? '予定へ戻る' : 'お知らせへ戻る'}</Link>;
}
