/** Japan-time UI input helper, deliberately independent of heavy editor component. */
export function fromJstInput(value:string):string|undefined {
  if(!value)return undefined;
  const instant=new Date(value + ":00+09:00");
  return Number.isFinite(instant.getTime())?instant.toISOString():undefined;
}
