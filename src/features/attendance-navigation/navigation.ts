/** Presentation-only destination and return-state helpers. Existing server decisions remain authoritative. */
export type NavKey = 'home' | 'events' | 'information' | 'family' | 'management' | 'account';
export type TeamChoice = { id: string; name: string };
export const destinations = [
  { key: 'home', label: 'ホーム', href: '/' },
  { key: 'events', label: '予定', href: '/events' },
  { key: 'information', label: 'お知らせ', href: '/information' },
  { key: 'family', label: '家族', href: '/settings?tab=family' },
] as const;
export function currentDestination(path: string, query: URLSearchParams): NavKey {
  if (path === '/settings') return query.get('tab') === 'family' ? 'family' : 'account';
  if (path.startsWith('/events') || /^\/teams\/[^/]+\/schedule$/.test(path)) return 'events';
  if (path.startsWith('/information')) return 'information';
  if (path.startsWith('/teams/')) return 'management';
  return 'home';
}
export function isStaffRole(role?: string) { return ['owner', 'admin', 'manager', 'coach'].includes(role ?? ''); }
export function isCreateRole(role?: string) { return ['owner', 'admin', 'manager'].includes(role ?? ''); }
export function teamIdFromPath(path: string): string | undefined {
  const match = /^\/teams\/([^/]+)\/(dashboard|schedule|members|stats|settings)(?:\/|$)/.exec(path);
  return match?.[1];
}
export function teamDestination(teamId: string, path: string, role?: string, query = new URLSearchParams()): string {
  const section = /^\/teams\/[^/]+\/(dashboard|schedule|members|stats|settings)(?:\/|$)/.exec(path)?.[1] || 'dashboard';
  const allowed = section === 'stats' ? isCreateRole(role) : ['members', 'settings'].includes(section) ? ['owner','admin'].includes(role ?? '') : true;
  const next = `/teams/${encodeURIComponent(teamId)}/${allowed ? section : 'dashboard'}`;
  const params = new URLSearchParams();
  // Carry only team-independent presentation state. Never carry page, subgroup, member, draft or other filters.
  for (const key of ['date', 'view']) {
    const val = query.get(key);
    if (key === 'date' && validDateKey(val)) params.set(key, val!);
    if (key === 'view' && (val === 'calendar' || val === 'list')) params.set(key, val);
  }
  return params.size ? `${next}?${params}` : next;
}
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
