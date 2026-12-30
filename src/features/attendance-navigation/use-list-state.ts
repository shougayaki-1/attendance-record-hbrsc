'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { formatJst } from '@/lib/date-utils';
import { listStateQuery, readListState, type ListState } from './navigation';
export function useListState(teamIds: string[]) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = new URLSearchParams(searchParams.toString());
  const state = readListState(query, teamIds, formatJst(new Date(), 'yyyy-MM-dd'));
  const update = useCallback((patch: Partial<ListState>) => {
    const current = new URLSearchParams(window.location.search);
    const latest = readListState(current, teamIds, formatJst(new Date(), 'yyyy-MM-dd'));
    const next = listStateQuery(current, {...latest, ...patch});
    window.history.replaceState(null, '', `${pathname}?${next}`);
  }, [pathname, teamIds]);
  return { pathname, state, query, update };
}
