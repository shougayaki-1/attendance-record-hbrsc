import { describe,expect,it } from "vitest";
import { gradeAt, gradeFromBirthDate, gradeLabel, validDate, academicYear, isActiveAt, dateKeyJst } from "./grade";
import { activeGroups, activeParticipant, changeRoster, newRoster, previewYear, queryRoster } from "./model";
import { confirmed,makeSchoolRoster,makeSizedRoster,makeTenPersonRoster,SAMPLE_DAY } from "./fixtures";
import { applyCsv,exportRosterCsv,inspectCsv, csvLine } from "./csv";
import { correctFinalOccurrence,sampleFinalOccurrence,summarizeFinalMembers } from "./history";

describe("チーム・氏名だけで開始",()=>{
  it("必須項目は名前のみ、学校種別・既定グループ・家族作成不要",()=>{
    const state=newRoster("t","  朝練  ");
    expect(state.team).toEqual({id:"t",name:"朝練",gradeEnabled:false,defaultAudience:"response-targets",
      defaultLateNewTarget:"first-until-start",shareApprovalRequired:false});
    expect(state.groups).toHaveLength(0);
    expect(state.participants).toHaveLength(0);
  });
  it("10人をDOBなしで登録、全員一意",()=>{
    const state=makeTenPersonRoster();
    expect(state.participants).toHaveLength(10);
    expect(new Set(state.participants.map(p=>p.id)).size).toBe(10);
    expect(state.participants.every(p=>p.dateOfBirth===undefined)).toBe(true);
    expect(queryRoster(state,{on:SAMPLE_DAY}).total).toBe(10);
  });
  it("同姓同名も別IDの新規者として追加",()=>{
    const state=makeTenPersonRoster();
    const changed=confirmed(state,"same-name",[{kind:"participant-add",id:"duplicate-name",input:{name:"参加者 1"},from:SAMPLE_DAY}]);
    expect(queryRoster(changed,{on:SAMPLE_DAY,search:"参加者 1"}).items.map(x=>x.id)).toContain("duplicate-name");
    expect(changed.participants).toHaveLength(11);
  });
  it("同じ操作を同じIDで再実行しても0件、内容変更は競合",()=>{
    const state=newRoster("t","チーム");
    const commands=[{kind:"participant-add" as const,id:"p",from:SAMPLE_DAY,input:{name:"選手"}}];
    const first=changeRoster(state,"once",state.revision,commands);
    expect(first.state).toBe("confirmed");
    if(first.state!=="confirmed") throw new Error("unexpected");
    expect(changeRoster(first.value,"once",state.revision,commands)).toEqual({state:"unchanged",writes:0,value:first.value});
    expect(changeRoster(first.value,"once",state.revision,[{...commands[0]!,input:{name:"変更"}}]).state).toBe("conflict");
  });
});
describe("学年と年度の評価",()=>{
  it.each([["2016-03-31",5,6],["2016-04-01",5,6],["2016-04-02",4,5]])("DOB %s", (birthday,before,after)=>{
    expect(gradeFromBirthDate(birthday,"2026-12-30")).toBe(before);
    expect(gradeFromBirthDate(birthday,"2027-04-01")).toBe(after);
  });
  it("JST 4/1開始、4/2誕生日区切りの境界を分離",()=>{
    expect(dateKeyJst("2027-03-31T14:59:59Z")).toBe("2027-03-31");
    expect(dateKeyJst("2027-03-31T15:00:00Z")).toBe("2027-04-01");
    expect(academicYear("2027-03-31")).toBe(2026);
    expect(academicYear("2027-04-01")).toBe(2027);
    expect(gradeFromBirthDate("2016-04-01","2027-03-31")).toBe(5);
    expect(gradeFromBirthDate("2016-04-01","2027-04-01")).toBe(6);
  });
  it("DOBなし手動学年の通常進級、例外上書きが可能",()=>{
    const person={id:"P1",teamId:"a",name:"P1",manualGrade:{baseYear:2026,grade:4}};
    expect(gradeAt(person,"2027-04-01")).toBe(5);
    expect(gradeAt({...person,manualGrade:{baseYear:2027,grade:4}},"2027-04-01")).toBe(4);
    expect(gradeAt({id:"P1",teamId:"a",name:"未設定"},"2027-04-01")).toBeUndefined();
  });
  it("暦の不正値、うるう日、未来DOBを区別",()=>{
    expect(validDate("2026-02-29")).toBe(false);
    expect(validDate("2024-02-29")).toBe(true);
    expect(validDate("2026-04-31")).toBe(false);
    expect(gradeFromBirthDate("2027-04-01","2026-12-30")).toBeUndefined();
    expect(gradeLabel(7)).toBe("中1");
    expect(gradeLabel(undefined)).toBe("未設定");
  });
  it("年度プレビュー自体では書き込みなし。卒業相当でも在籍は保持",()=>{
    const state=makeSchoolRoster();
    const current=confirmed(state,"grade6",[{kind:"participant-edit",id:"P1",input:{name:"選手 1",manualGrade:{baseYear:2026,grade:6}}}]);
    const original=JSON.stringify(current);
    const year=previewYear(current,"2027-03-31","2027-04-01");
    expect(year.progression.find(x=>x.id==="P1")).toMatchObject({before:6,after:7,graduationCandidate:true});
    expect(activeParticipant(current,"P1","2027-04-01")).toBe(true);
    expect(JSON.stringify(current)).toBe(original);
  });
});
describe("グループ・入退団・名簿読み取り",()=>{
  it("A/B/GKの複数所属、分類は任意、重複なし",()=>{
    const state=makeSchoolRoster();
    expect(activeGroups(state,"P4",SAMPLE_DAY)).toEqual(["A","GK"]);
    expect(state.groups.find(x=>x.id==="GK")?.categoryId).toBeUndefined();
    expect(queryRoster(state,{on:SAMPLE_DAY,group:"A",grade:4}).items.map(x=>x.id)).toEqual(["P3","P4"]);
    expect(queryRoster(state,{on:SAMPLE_DAY,group:"A"}).total).toBe(4);
    const same=changeRoster(state,"groups-same",state.revision,[{kind:"membership",id:"P4",groupIds:["GK","A","GK"],effective:SAMPLE_DAY}]);
    expect(same).toEqual({state:"unchanged",value:state,writes:0});
  });
  it("分類変更はグループの所属に影響しない",()=>{
    const state=makeSchoolRoster();
    const after=confirmed(state,"move-group",[{kind:"group",group:{id:"A",name:"練習A",categoryId:undefined}}]);
    expect(after.memberships).toEqual(state.memberships);
    expect(queryRoster(after,{on:SAMPLE_DAY,group:"A"}).total).toBe(4);
  });
  it("未知グループの追加時は名簿更新を丸ごと取り消す",()=>{
    const state=makeSchoolRoster();
    const before=JSON.stringify(state);
    const result=changeRoster(state,"bad-group",state.revision,[{kind:"participant-add",id:"new",input:{name:"new"},from:SAMPLE_DAY,groupIds:["missing"]}]);
    expect(result.state).toBe("rejected");
    expect(JSON.stringify(state)).toBe(before);
  });
  it("適用日に所属を差分変更、過去の所属は保全",()=>{
    const state=makeSchoolRoster();
    const after=confirmed(state,"switch",[{kind:"membership",id:"P4",groupIds:["B","GK"],effective:"2027-04-01"}]);
    expect(activeGroups(after,"P4","2027-03-31")).toEqual(["A","GK"]);
    expect(activeGroups(after,"P4","2027-04-01")).toEqual(["B","GK"]);
    expect(state.memberships.find(m=>m.participantId==="P4"&&m.groupId==="GK"))
      .toEqual(after.memberships.find(m=>m.participantId==="P4"&&m.groupId==="GK"));
    expect(isActiveAt({from:"2027-03-01",until:"2027-04-01"},"2027-04-01")).toBe(false);
  });
  it("退団は指定日以降。再入団しても旧グループは勝手に復活しない",()=>{
    const state=makeSchoolRoster();
    const retired=confirmed(state,"leave",[{kind:"participant-leave",id:"P4",until:"2027-04-01"}]);
    expect(activeParticipant(retired,"P4","2027-03-31")).toBe(true);
    expect(activeParticipant(retired,"P4","2027-04-01")).toBe(false);
    expect(activeGroups(retired,"P4","2027-03-31")).toEqual(["A","GK"]);
    expect(activeGroups(retired,"P4","2027-04-01")).toEqual([]);
    const returned=confirmed(retired,"return",[{kind:"participant-enroll",id:"P4",from:"2027-05-01"}]);
    expect(activeParticipant(returned,"P4","2027-05-01")).toBe(true);
    expect(activeGroups(returned,"P4","2027-05-01")).toEqual([]);
  });
  it.each([80,300] as const)("%i人の初期50件・全体検索・カーソルページング",size=>{
    const state=makeSizedRoster(size);
    const page=queryRoster(state,{on:SAMPLE_DAY});
    expect(page.items).toHaveLength(50);
    expect(page.total).toBe(size);
    expect(queryRoster(state,{on:SAMPLE_DAY,cursor:page.nextCursor}).items[0]?.id).toBe("P051");
    expect(queryRoster(state,{on:SAMPLE_DAY,search:"参加者075"}).items.map(x=>x.id)).toEqual(["P075"]);
    expect(page.items.every(x=>!("dateOfBirth" in x))).toBe(true);
  });
  it("共有状態は実際に渡された関係から計算し、欠落時は未確認",()=>{
    const state=makeTenPersonRoster();
    expect(queryRoster(state,{on:SAMPLE_DAY}).items.every(p=>p.linked===undefined)).toBe(true);
    const links=[{teamId:state.team.id,participantId:"P1",accountId:"synthetic-account",status:"active" as const,relationship:"self" as const}];
    expect(queryRoster(state,{on:SAMPLE_DAY,links,linkStatus:"linked"}).total).toBe(1);
    expect(queryRoster(state,{on:SAMPLE_DAY,links,linkStatus:"unlinked"}).total).toBe(9);
  });
});
describe("CSVの差分・原子的な反映",()=>{
  it("氏名のみを51件事前確認、未保存件数と反映後を分離",async()=>{
    const state=newRoster("t","CSV");
    const csv="氏名\n"+Array.from({length:51},(_,i)=>"参加者"+(i+1)).join("\n");
    const preview=await inspectCsv(state,csv,SAMPLE_DAY,"csv-a");
    expect(preview.errors).toEqual([]);
    expect(preview.rows.every(x=>x.action==="追加")).toBe(true);
    expect(state.participants).toHaveLength(0);
    const result=applyCsv(state,preview);expect(result.state).toBe("confirmed");
    if(result.state!=="confirmed")throw new Error("unexpected");
    expect(result.value.participants).toHaveLength(51);
    expect(applyCsv(result.value,preview)).toEqual({state:"unchanged",value:result.value,writes:0});
  });
  it("未解決ID/無効な列が1件あれば全行未反映",async()=>{
    const state=makeSchoolRoster();
    const preview=await inspectCsv(state,"参加者ID,氏名\nP1,変更\nmissing,別人",SAMPLE_DAY,"csv-invalid");
    expect(preview.rows.map(x=>x.action)).toEqual(["更新","要確認"]);
    expect(applyCsv(state,preview).state).toBe("rejected");
    expect(state.participants[0]?.name).toBe("選手 1");
    const invalid=await inspectCsv(state,"氏名,謎\n氏名,謎",SAMPLE_DAY,"bad-column");
    expect(invalid.errors).not.toEqual([]);
  });
  it("既存IDで更新、空欄で学年・所属を消さない",async()=>{
    const state=makeSchoolRoster();
    const preview=await inspectCsv(state,"参加者ID,氏名,学年,グループID\nP4,名前変更,,",SAMPLE_DAY,"csv-patch");
    const result=applyCsv(state,preview);
    expect(result.state).toBe("confirmed");if(result.state!=="confirmed")throw new Error("unexpected");
    expect(result.value.participants.find(p=>p.id==="P4")).toMatchObject({name:"名前変更",manualGrade:{baseYear:2026,grade:4}});
    expect(activeGroups(result.value,"P4",SAMPLE_DAY)).toEqual(["A","GK"]);
  });
  it("表示中に名簿が変わったらプレビューの反映は競合",async()=>{
    const state=makeTenPersonRoster();
    const preview=await inspectCsv(state,"氏名\n追加",SAMPLE_DAY,"csv-late");
    const next=confirmed(state,"elsewhere",[{kind:"participant-edit",id:"P1",input:{name:"改名"}}]);
    expect(applyCsv(next,preview).state).toBe("conflict");
  });
  it("既存出力の戻しは変更0件",async()=>{
    const state=makeSchoolRoster();
    const preview=await inspectCsv(state,exportRosterCsv(state,SAMPLE_DAY),SAMPLE_DAY,"csv-roundtrip");
    expect(preview.errors).toEqual([]);
    expect(preview.rows.every(row=>row.action==="変更なし")).toBe(true);
    expect(applyCsv(state,preview)).toEqual({state:"unchanged",value:state,writes:0});
    expect(csvLine(['名前,"二"'])).toBe('"名前,""二"""');
  });
});
describe("確定履歴・統計・訂正",()=>{
  it("確定6人基準、回答率4/6、参加予定3、実績を推定しない",()=>{
    const snap=sampleFinalOccurrence("synthetic-team-a");
    expect(summarizeFinalMembers(snap.members)).toMatchObject({target:6,answered:4,plannedPresent:3,unanswered:2,
      actualPresent:0,actualAbsent:0,responseRate:4/6,plannedPresenceRate:3/6,recheck:0});
    expect(summarizeFinalMembers([])).toMatchObject({target:0,responseRate:null,plannedPresenceRate:null});
  });
  it("年度・所属・退団の変更後も集計結果を保存済みスナップショットから出す",()=>{
    const snap=sampleFinalOccurrence("synthetic-team-a");
    const state=makeSchoolRoster();
    const original=JSON.stringify(snap);
    confirmed(state,"next",[{kind:"participant-leave",id:"P1",until:"2027-04-01"},
      {kind:"membership",id:"P3",groupIds:["B"],effective:"2027-04-01"}]);
    expect(JSON.stringify(snap)).toBe(original);
    expect(summarizeFinalMembers(snap.members).target).toBe(6);
  });
  it("理由付き明示訂正は旧値を残し回の分母不変。競合・再実行を判定",()=>{
    const snap=sampleFinalOccurrence("synthetic-team-a");
    const input={participantId:"P1",actorLabel:"合成運営",at:"2026-03-21T09:00:00+09:00",reason:"記録誤り",response:"absent" as const,actual:null,needsConfirmation:false};
    expect(correctFinalOccurrence(snap,1,{...input,reason:""}).state).toBe("rejected");
    const change=correctFinalOccurrence(snap,1,input);
    expect(change.state).toBe("confirmed");if(change.state!=="confirmed")throw new Error("unexpected");
    expect(change.correction.before.response).toBe("present");
    expect(change.correction.after.response).toBe("absent");
    expect(summarizeFinalMembers(change.snapshot.members)).toMatchObject({target:6,answered:4,plannedPresent:2});
    expect(correctFinalOccurrence(change.snapshot,1,input).state).toBe("conflict");
    expect(correctFinalOccurrence(change.snapshot,2,input).state).toBe("unchanged");
  });
  it("再確認待ちを未回答・回答済と区別",()=>{
    const snap=sampleFinalOccurrence("synthetic-team-a");
    const rows=snap.members.map(m=>m.participantId==="P1"?{...m,needsConfirmation:true}:m);
    expect(summarizeFinalMembers(rows)).toMatchObject({target:6,answered:3,unanswered:2,recheck:1,plannedPresent:2});
  });
});
