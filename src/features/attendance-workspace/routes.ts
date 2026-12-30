/** Local, synthetic workspace navigation. Does not implement application authorization. */
export const workspacePages = ['home', 'schedule', 'notices', 'family', 'manage', 'account', 'roster', 'staff', 'delivery', 'single'] as const;
export type WorkspacePage = typeof workspacePages[number];
export type ScheduleView = 'list' | 'calendar';
export interface WorkspaceRoute {
  page: WorkspacePage;
  date: string;
  scheduleView: ScheduleView;
  detailId: string | null;
  editorId: string | null;
  noticeFilter: 'all' | 'unread' | 'important';
}
export const defaultWorkspaceRoute: WorkspaceRoute = { page: 'home', date: '2027-01-07', scheduleView: 'list', detailId: null, editorId: null, noticeFilter: 'all' };
const dateValid = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
export function parseWorkspaceRoute(hash: string): WorkspaceRoute {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const page = workspacePages.find(value => value === p.get('page')) ?? 'home';
  const date = p.get('date') ?? '';
  const noticeFilter = p.get('noticeFilter');
  return {
    page, date: dateValid(date) ? date : defaultWorkspaceRoute.date,
    scheduleView: p.get('view') === 'calendar' ? 'calendar' : 'list',
    detailId: page === 'schedule' ? p.get('detail') || null : null,
    editorId: page === 'schedule' ? p.get('editor') || null : null,
    noticeFilter: noticeFilter === 'unread' || noticeFilter === 'important' ? noticeFilter : 'all',
  };
}
export function workspaceHash(route: WorkspaceRoute) {
  const p = new URLSearchParams({ page: route.page, date: route.date, view: route.scheduleView, noticeFilter: route.noticeFilter });
  if (route.page === 'schedule' && route.detailId) p.set('detail', route.detailId);
  if (route.page === 'schedule' && route.editorId) p.set('editor', route.editorId);
  return '#' + p.toString();
}
export function moveTo(route: WorkspaceRoute, page: WorkspacePage, options?: Partial<WorkspaceRoute>): WorkspaceRoute {
  return { ...route, page, detailId: null, editorId: null, ...options };
}
export function monthDates(date: string): string[] {
  const first = new Date(date.slice(0,7)+'-01T00:00:00Z');
  const year = first.getUTCFullYear(), month = first.getUTCMonth(), days = new Date(Date.UTC(year,month+1,0)).getUTCDate();
  return Array.from({length:days},(_,index)=>new Date(Date.UTC(year,month,index+1)).toISOString().slice(0,10));
}
export function moveMonth(date:string, step:number) {
  const current = new Date(date+'T00:00:00Z');
  return new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+step,1)).toISOString().slice(0,10);
}
