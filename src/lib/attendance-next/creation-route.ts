const appOrigin='https://attendance.invalid';
/** Ordinary navigation from an existing screen; not an authentication redirect.
 * Only known local destinations and the selected new team's ID are retained. */
export function createTeamReturnPath(value:unknown):string|null {
  if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||value.includes('\\')) return null;
  try {
    const url=new URL(value,appOrigin);
    if(url.origin!==appOrigin) return null;
    const path=url.pathname;
    if(path==='/attendance-next') {
      const id=url.searchParams.get('teamId');
      return id?path+'?teamId='+encodeURIComponent(id):path;
    }
    if(path==='/onboarding') return '/onboarding?mode=join';
    if(['/','/events','/information','/family','/settings','/manage'].includes(path)) return path;
    if(/^\/teams\/[0-9a-f-]{36}\/(dashboard|members|settings|events|information)$/i.test(path)) return path;
    return null;
  }catch{return null;}
}
