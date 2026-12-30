import { formatJst } from '@/lib/date-utils';
/** Keep a single visual row for each supplied ID. A confirmed row replaces a matching transient row. */
export function mergeDisplayRows<T extends {id:string}>(transient:readonly T[],confirmed:readonly T[],key:(item:T)=>string=item=>item.id):T[]{
  const byId=new Map<string,T>();
  for(const item of transient)byId.set(key(item),item);
  for(const item of confirmed)byId.set(key(item),item);
  return [...byId.values()];
}
export function calendarDateKey(instant:string|null|undefined):string {
  return formatJst(instant,'yyyy-MM-dd');
}
export function dateKeys(instants:readonly (string|null|undefined)[]):Set<string> {
  return new Set(instants.map(calendarDateKey).filter(Boolean));
}
export function splitDisplayCandidates<T>(items:readonly T[],isPending:(item:T)=>boolean){
  const pending:T[]=[],upcoming:T[]=[];
  for(const item of items)(isPending(item)?pending:upcoming).push(item);
  return {pending,upcoming};
}
