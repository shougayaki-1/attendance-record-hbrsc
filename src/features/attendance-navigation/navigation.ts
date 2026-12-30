/** Presentation-only list and return-state helpers. Existing route decisions remain authoritative. */
export function validDateKey(value: string | null): boolean {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
export type ListState = { team: string; view: 'calendar' | 'list'; date: string; filter: 'all' | 'unread' | 'important' };
export function readListState(query: URLSearchParams, teamIds: string[], today: string): ListState {
  const team = query.get('team');
  const view = query.get('view');
  const date = query.get('date');
  const filter = query.get('filter');
  return { team: team && teamIds.includes(team) ? team : 'all', view: view === 'calendar' ? view : 'list', date: validDateKey(date) ? date! : today, filter: filter === 'unread' || filter === 'important' ? filter : 'all' };
}
export function listStateQuery(query: URLSearchParams, state: ListState): URLSearchParams {
  const next = new URLSearchParams(query);
  next.set('team', state.team); next.set('view', state.view); next.set('date', state.date);
  if (state.filter === 'all') next.delete('filter'); else next.set('filter', state.filter);
  return next;
}
/** Return only to known list destinations and known display parameters. */
export function listReturn(path: string, query: URLSearchParams, fallback: '/events' | '/information'): string {
  const safePath = path === fallback || (fallback === '/events' && /^\/teams\/[a-zA-Z0-9_-]+\/schedule$/.test(path)) ? path : fallback;
  const selected = new URLSearchParams();
  const date = query.get('date'); const view = query.get('view'); const team = query.get('team'); const filter = query.get('filter');
  if (validDateKey(date)) selected.set('date', date!);
  if (view === 'list' || view === 'calendar') selected.set('view', view);
  if (team && /^[a-zA-Z0-9_-]+$/.test(team)) selected.set('team', team);
  if (filter === 'unread' || filter === 'important') selected.set('filter', filter);
  for (const key of ['page', 'per_page']) { const val = query.get(key); if (val && /^[1-9]\d{0,5}$/.test(val)) selected.set(key, val); }
  return selected.size ? `${safePath}?${selected}` : safePath;
}
export function detailHref(id: string, kind: '/events' | '/information', path: string, query: URLSearchParams): string {
  const params = new URLSearchParams({ returnTo: listReturn(path, query, kind) });
  return `${kind}/${encodeURIComponent(id)}?${params}`;
}
export function detailReturn(query: URLSearchParams, kind: '/events' | '/information'): string {
  const value = query.get('returnTo') ?? '';
  const [path, search = ''] = value.split('?');
  return listReturn(path || kind, new URLSearchParams(search), kind);
}
