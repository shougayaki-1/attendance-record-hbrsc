"use client";

import { useMemo, useState } from "react";
import type { ReadResult, RosterRead } from "@/lib/attendance-next/data-port";
import { ordinaryGradeLabel, projectRosterReadResult, type ConfirmedRosterYearProjection, type RosterPresentationOptions } from "@/lib/attendance-next/roster-display";
import { NextRosterPage, NextRosterYearSummary } from "./roster-page";

export interface SuppliedNextRoster {
    result: ReadResult<RosterRead>;
    options: Pick<RosterPresentationOptions,"gradeEnabled"|"groupLabels">;
    year?: ConfirmedRosterYearProjection;
}

/** Uses only the explicitly supplied roster; no new route, fetch or legacy write ID. */
export function RosterConnectedView({ roster }: { roster:SuppliedNextRoster }) {
    const [search,setSearch]=useState("");
    const [group,setGroup]=useState("");
    const [grade,setGrade]=useState("");
    const [year,setYear]=useState(false);
    const result=roster.result;
    const gradeValue=grade==="unknown"?"unknown":grade?Number(grade):undefined;
    const options={...roster.options,search,groupId:group||undefined,grade:gradeValue} as RosterPresentationOptions;
    const page=projectRosterReadResult(result,options);
    const grades=useMemo(()=>result.state==="ready"?[...new Set(result.value.rows.flatMap(row=>row.grade===undefined?[]:[row.grade]))].sort((a,b)=>a-b):[],[result]);
    return <div className="space-y-4 w-full">
        {result.state==="ready"&&<div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 flex-1 min-w-36 text-sm">
                氏名で検索 <input className="rounded border px-2 py-2" value={search} onChange={e=>setSearch(e.target.value)}/>
            </label>
            {!!roster.options.groupLabels?.length&&<label className="grid gap-1 text-sm">グループ
                <select className="rounded border px-2 py-2" value={group} onChange={e=>setGroup(e.target.value)}>
                    <option value="">全グループ</option>{roster.options.groupLabels.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
                </select>
            </label>}
            {roster.options.gradeEnabled&&<label className="grid gap-1 text-sm">学年
                <select className="rounded border px-2 py-2" value={grade} onChange={e=>setGrade(e.target.value)}>
                    <option value="">全学年</option><option value="unknown">未設定</option>
                    {grades.map(value=><option key={value} value={String(value)}>{ordinaryGradeLabel(value)}</option>)}
                </select>
            </label>}
            <button type="button" className="rounded border px-2 py-2 text-sm" onClick={()=>{setSearch("");setGroup("");setGrade("");}}>絞り込みを解除</button>
        </div>}
        <NextRosterPage page={page}/>
        {result.state==="ready"&&<>
            <p className="text-sm text-muted-foreground">この名簿の書き込みは未接続です。登録・編集の完了は表示しません。</p>
            {!!roster.year&&<><button type="button" aria-expanded={year} className="rounded border px-2 py-2 text-sm" onClick={()=>setYear(value=>!value)}>次年度の名簿</button>
                {year&&<NextRosterYearSummary projection={roster.year}/>}</>}
        </>}
    </div>;
}
