import type { DateKey } from "@/lib/attendance-web/contracts";
import { academicYear, validDate } from "./grade";
import { activeGroups, changeRoster, type ParticipantInput, type RosterCommand, type RosterState, type RosterResult } from "./model";

export type CsvAction = "追加" | "更新" | "変更なし" | "要確認";
export interface CsvPreviewRow { line: number; action: CsvAction; name: string; id?: string; command?: RosterCommand[]; message?: string }
export interface CsvPreview {
  teamId: string;
  revision: number;
  operationId: string;
  rows: CsvPreviewRow[];
  errors: string[];
}
type CsvInput = Record<string,string|undefined>;
const notBlank = (value:string|undefined) => value?.trim() ?? "";

/** The CSV parser is loaded at the point of use instead of adding it to the initial roster bundle. */
export async function inspectCsv(state: RosterState, source: string, on: DateKey, operationId: string): Promise<CsvPreview> {
  const result: CsvPreview = {teamId:state.team.id,revision:state.revision,operationId,rows:[],errors:[]};
  if (!validDate(on)) { result.errors.push("適用日が正しくありません"); return result; }
  if (new TextEncoder().encode(source).byteLength > 2_000_000) {
    result.errors.push("CSV は2 MB以内で読み込んでください"); return result;
  }
  const { default: Papa } = await import("papaparse");
  const parsed = Papa.parse<CsvInput>(source.replace(/^\uFEFF/,""), {
    header: true, delimiter: ",", skipEmptyLines: "greedy", transformHeader: h => h.trim(),
  });
  if (parsed.errors.length || parsed.meta.renamedHeaders && Object.keys(parsed.meta.renamedHeaders).length) {
    result.errors.push("列名・引用符または行の形式が正しくありません"); return result;
  }
  if (!parsed.meta.fields?.includes("氏名")) { result.errors.push("「氏名」列が必要です"); return result; }
  const known = ["参加者ID","氏名","生年月日","学年","基準年度","グループID"];
  if (parsed.meta.fields.some(field=>!known.includes(field))) {
    result.errors.push("未対応の列があります。新しいテンプレートを使用してください"); return result;
  }
  if (parsed.data.length > 1000) { result.errors.push("一度に登録できるのは1,000件までです"); return result; }
  const byId=new Map(state.participants.filter(p=>p.teamId===state.team.id).map(p=>[p.id,p]));
  const seen=new Set<string>();
  let simulated=state;
  for (const [index,row] of parsed.data.entries()) {
    const line=index+2;
    const id=row["参加者ID"]?.trim();
    const name=notBlank(row["氏名"]);
    const birthday=notBlank(row["生年月日"]);
    const grade=notBlank(row["学年"]);
    const baseYear=notBlank(row["基準年度"]);
    const groupCell=notBlank(row["グループID"]);
    const issue=(message:string)=>result.rows.push({line,action:"要確認",name,id,message});
    if (id && seen.has(id)) { issue("同じ参加者IDが複数行あります"); continue; }
    if (id) seen.add(id);
    if (!name) { issue("氏名が必要です"); continue; }
    const old=id?byId.get(id):undefined;
    if (id && !old) { issue("このチームの参加者IDが見つかりません"); continue; }
    if (birthday && (!state.team.gradeEnabled || !validDate(birthday) || birthday>on)) {
      issue("生年月日を確認してください"); continue;
    }
    if ((grade || baseYear) && (!state.team.gradeEnabled || !grade || !Number.isInteger(Number(grade)) ||
      Number(grade)<1 || Number(grade)>100 || (baseYear!==""&&!/^\d{4}$/.test(baseYear)))) {
      issue("学年と基準年度を確認してください"); continue;
    }
    // Empty input does not clear existing optional fields; explicit edits belong to participant detail.
    const input:ParticipantInput={name,
      ...(birthday?{dateOfBirth:birthday}:old?.dateOfBirth?{dateOfBirth:old.dateOfBirth}:{}),
      ...(grade?{manualGrade:{grade:Number(grade),baseYear:baseYear?Number(baseYear):academicYear(on)}}:
        old?.manualGrade?{manualGrade:old.manualGrade}:{})};
    const groupIds=groupCell ? groupCell.split(";").map(x=>x.trim()).filter(Boolean) : [];
    const commands:RosterCommand[] = old
      ? [{kind:"participant-edit",id:old.id,input}, ...(groupCell?[{kind:"membership" as const,id:old.id,groupIds,effective:on}]:[])]
      : [{kind:"participant-add",id:"csv:"+operationId+":"+line,input,from:on,groupIds}];
    if (old && groupCell==="") { /* Existing group membership is retained. */ }
    const check=changeRoster(simulated,"preview:"+operationId+":"+line,simulated.revision,commands);
    if (check.state==="rejected"||check.state==="conflict") { issue(check.message); continue; }
    simulated=check.value;
    result.rows.push({line,action:old?(check.writes?"更新":"変更なし"):"追加",name,id:old?.id,
      ...(check.writes?{command:commands}:{}), ...(old?{}:{message:"新しい参加者として登録（同姓同名は別人）"})});
  }
  return result;
}
export function applyCsv(state: RosterState, preview: CsvPreview): RosterResult {
  if (preview.teamId!==state.team.id) return {state:"rejected",message:"対象チームが変わりました"};
  if (preview.errors.length||preview.rows.some(row=>row.action==="要確認")) return {state:"rejected",message:"要確認の行を修正してください。まだ登録していません"};
  return changeRoster(state,preview.operationId,preview.revision,preview.rows.flatMap(row=>row.command??[]));
}
export function csvLine(fields:string[]):string {
  return fields.map(v=>'"'+v.replace(/"/g,'""')+'"').join(",");
}
function spreadsheetText(v:string): string {
  return /^[=+\-@\t\r]/.test(v)? "'"+v : v;
}
export function exportRosterCsv(state:RosterState,on:DateKey):string {
  const header=["参加者ID","氏名",...(state.team.gradeEnabled?["生年月日","学年","基準年度"]:[]),"グループID"];
  return "\uFEFF"+[csvLine(header),...state.participants.filter(p=>p.teamId===state.team.id).map(p=>csvLine([
    spreadsheetText(p.id),spreadsheetText(p.name),
    ...(state.team.gradeEnabled?[p.dateOfBirth??"",p.manualGrade?String(p.manualGrade.grade):"",p.manualGrade?String(p.manualGrade.baseYear):""]:[]),
    activeGroups(state,p.id,on).join(";"),
  ]))].join("\r\n");
}
