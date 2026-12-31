export const homeHref = '/';
export const createHref = '/teams/new';
export const rosterHref = (id:string) => '/teams/'+encodeURIComponent(id);
const teamIdPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function createFrom(pathname:string) {
  const id=pathname.match(/^\/teams\/([^/]+)$/)?.[1];
  return id&&teamIdPattern.test(id)?createHref+'?fromTeam='+encodeURIComponent(id):createHref;
}
export function backFromCreate(id:unknown) {
  return typeof id==='string'&&teamIdPattern.test(id)?rosterHref(id):homeHref;
}
