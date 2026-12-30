import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { RosterWorkspace } from "../../src/features/attendance-roster/roster-workspace";
import { HistoryWorkspace } from "../../src/features/attendance-roster/history-workspace";
import { makeSchoolRoster,makeSizedRoster,makeTenPersonRoster,SAMPLE_DAY,DEMO_TEAM_ID } from "../../src/features/attendance-roster/fixtures";
import { sampleFinalOccurrence } from "../../src/features/attendance-roster/history";
import "./style.css";

function Demo(){
 const [mode,setMode]=useState("create");
 const seed=mode==="school"?makeSchoolRoster():mode==="large"?makeSizedRoster(300):mode==="adult"?makeTenPersonRoster():undefined;
 return <><header className="border-b bg-slate-50 p-3">
 <p className="font-medium">Attendance / 合成検証（保存はメモリのみ）</p>
 <label className="flex flex-wrap items-center gap-2 text-sm">検証ケース<select className="rounded-md border p-2" value={mode} onChange={e=>setMode(e.target.value)}>
 <option value="create">新規チーム作成</option><option value="adult">成人10名</option><option value="school">少年団8名</option><option value="large">名簿300名</option><option value="history">確定履歴</option>
 </select></label></header>
 {mode==="history"?<HistoryWorkspace key={mode} initialSnapshot={sampleFinalOccurrence(DEMO_TEAM_ID)} now="2026-12-30T15:00:00+09:00"/>:
 <RosterWorkspace key={mode} initialState={seed} on={SAMPLE_DAY}/>}</>;
}
createRoot(document.getElementById("root")!).render(<React.StrictMode><Demo/></React.StrictMode>);
