// @vitest-environment jsdom
import {act,type ReactNode} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {createClient} from '@/utils/supabase/server';
import Home from '../app/(work)/page';
import NewTeam from '../app/(work)/teams/new/page';
import Roster from '../app/(work)/teams/[teamId]/page';
import WorkLayout from '../app/(work)/layout';
import {backFromCreate,createFrom} from '../ui/routes';
import {requireAccount} from '../data/account';

const nav=vi.hoisted(()=>({path:'/',replace:vi.fn(),refresh:vi.fn()}));
vi.mock('next/navigation',()=>({usePathname:()=>nav.path,useRouter:()=>nav,redirect:(to:string)=>{throw new Error('Redirect '+to);}}));
vi.mock('@/utils/supabase/server',()=>({createClient:vi.fn()}));
// React 18's RSC-only cache export does not exist in the jsdom renderer.
// Keep all authentication reads in place; just omit render-local memoization.
vi.mock('react',async original=>({...await original<typeof import('react')>(),cache:<T,>(f:T)=>f}));

const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
type Team={id:string;name:string;participantId:null;creationRequestId:string};
type Person={participant_id:string;name:string;date_of_birth:null;grade:null;group_ids:never[]};
type Payload={teamId?:string;name?:string;requestId?:string};
let teams:Team[],rows:Map<string,Person[]>,receipts:Map<string,{id:string;teamId:string;name:string}>;
let ops:{op:string;data:Payload}[],loseCreateResponse:boolean,loseAddResponse:boolean,failingRead:string|null,user:{id:string;is_anonymous?:boolean}|null;
let root:Root, box:HTMLDivElement;
// Only the network boundary is a test double. All screen modules, ordinary
// server actions, receipt checks and row projections are actual product code.
async function rpc(fn:string,{op,payload:p}:{op:string;payload:Payload}) {
  expect(fn).toBe('attendance_next_workspace');ops.push({op,data:{...p}});
  if(op===failingRead)return {error:'synthetic read failed',data:null};
  if(op==='teams')return {error:null,data:teams.map(t=>({...t}))};
  if(op==='roster')return {error:null,data:rows.get(p.teamId!)??[]};
  if(op==='team-create'){
    const id=teams.some(t=>t.id===A)?B:A;teams.push({id,name:p.name!,participantId:null,creationRequestId:p.requestId!});rows.set(id,[]);
    if(loseCreateResponse)return {error:'response unavailable',data:null};
    return {error:null,data:id};
  }
  if(op==='participant-add'){
    const list=rows.get(p.teamId!)!;const id='22222222-2222-4222-8222-'+String(list.length+1).padStart(12,'0');
    list.push({participant_id:id,name:p.name!,date_of_birth:null,grade:null,group_ids:[]});
    receipts.set(p.requestId!,{id,teamId:p.teamId!,name:p.name!});
    if(loseAddResponse)return {error:'response unavailable',data:null};
    return {error:null,data:id};
  }
  if(op==='participant-result')return {error:null,data:receipts.get(p.requestId!)};
  throw Error('unnecessary operation '+op);
}
beforeEach(()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();sessionStorage.clear();
  teams=[];rows=new Map();receipts=new Map();ops=[];loseCreateResponse=false;loseAddResponse=false;failingRead=null;user={id:'test-account'};nav.path='/';
  vi.mocked(createClient).mockResolvedValue({auth:{getUser:async()=>({data:{user},error:null})},rpc} as unknown as Awaited<ReturnType<typeof createClient>>);
  box=document.body.appendChild(document.createElement('div'));root=createRoot(box);
});
afterEach(()=>{act(()=>root.unmount());box.remove();vi.unstubAllGlobals();});
async function render(path:string,body:Promise<ReactNode>){
  nav.path=path;const content=await WorkLayout({children:await body});await act(async()=>root.render(content));
}
const goHome=()=>render('/',Home());
const goCreate=(fromTeam?:string)=>render('/teams/new',NewTeam({searchParams:Promise.resolve({fromTeam})}));
const goRoster=(teamId:string)=>render('/teams/'+teamId,Roster({params:Promise.resolve({teamId})}));
function href(label:string){return [...box.querySelectorAll('a')].find(e=>e.textContent===label)?.getAttribute('href');}
async function fill(name:string) {
  const input=box.querySelector('input')!;
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,name);
    input.dispatchEvent(new Event('input',{bubbles:true}));});
}
async function click(label:string) {
  const button=[...box.querySelectorAll('button')].find(b=>b.textContent===label)!;
  expect(button.disabled).toBe(false);await act(async()=>button.click());
}
it('completes team-name only → same-ID empty roster → two separate equal names → leave and revisit',async()=>{
  await goHome();
  expect([...box.querySelectorAll('a')].filter(a=>a.textContent==='チームを作成').map(a=>a.getAttribute('href'))).toEqual(['/teams/new','/teams/new']);
  await goCreate();expect(box.querySelectorAll('input')).toHaveLength(1);
  await fill('朝練');await click('作成する');expect(nav.replace).toHaveBeenCalledExactlyOnceWith('/teams/'+A);
  await goRoster(A);expect(box.textContent).toContain('参加者 0名');expect(teams[0]?.participantId).toBeNull();
  for(let i=1;i<=2;i++){await fill('同姓同名');await click('追加する');await goRoster(A);expect(box.textContent).toContain('参加者 '+i+'名');}
  expect(new Set(rows.get(A)?.map(p=>p.participant_id)).size).toBe(2);
  expect(href('‹ チーム一覧')).toBe('/');await goHome();expect(box.querySelector('a[href="/teams/'+A+'"]')?.textContent).toContain('朝練');
  await goRoster(A);expect([...box.querySelectorAll('.aw-roster li')].map(li=>li.textContent)).toEqual(['同姓同名','同姓同名']);
  expect(ops.filter(c=>c.op==='team-create')).toHaveLength(1);
  expect(ops.filter(c=>c.op==='participant-add')).toHaveLength(2);
  expect(ops.some(c=>['publish','schedule','answers','register'].includes(c.op))).toBe(false);
});
it('does not resend an ambiguous create after leaving / coming back; checks the ordinary receipt',async()=>{
  loseCreateResponse=true;await goCreate();await fill('午後練');await click('作成する');
  expect(box.querySelector('[role=alert]')?.textContent).toContain('再送せず');
  await goHome();await goCreate();expect(box.querySelector('input')?.value).toBe('午後練');
  await click('結果を確認');expect(nav.replace).toHaveBeenCalledExactlyOnceWith('/teams/'+A);
  expect(ops.filter(c=>c.op==='team-create')).toHaveLength(1);
});
it('never claims an unavailable roster is empty or defaults to another team',async()=>{
  teams.push({id:A,name:'別チーム',participantId:null,creationRequestId:A});
  await goRoster(B);expect(box.textContent).not.toContain('0名');expect(box.textContent).not.toContain('別チーム');
  expect(href('同じ名簿を再読み込み')).toBe('/teams/'+B);expect(ops.filter(c=>c.op==='roster')).toHaveLength(0);
  failingRead='roster';await goRoster(A);expect(box.querySelector('[role=alert]')).not.toBeNull();expect(box.querySelector('input')).toBeNull();
});
it('returns to the requesting roster when cancelling and never accepts an arbitrary return URL',async()=>{
  expect(createFrom('/teams/'+B)).toBe('/teams/new?fromTeam='+B);
  await goCreate(B);expect(href('キャンセル')).toBe('/teams/'+B);
  expect(backFromCreate(['x',B])).toBe('/');expect(backFromCreate('https://example.invalid')).toBe('/');
});
it('registers new members only in the specified team after returning from another one',async()=>{
  for(const id of [A,B]){teams.push({id,name:id===A?'第一':'第二',participantId:null,creationRequestId:id});rows.set(id,[]);}
  await goRoster(B);await fill('花子');await click('追加する');await goRoster(A);expect(box.textContent).not.toContain('花子');
  await goRoster(B);expect(box.textContent).toContain('花子');expect(ops.filter(c=>c.op==='participant-add').map(c=>c.data.teamId)).toEqual([B]);
});
it('requires the ordinary signed-in non-anonymous account before exposing workspace data',async()=>{
  user=null;await expect(requireAccount()).rejects.toThrow('Redirect /login');
  user={id:'anonymous-test',is_anonymous:true};await expect(Home()).rejects.toThrow('Redirect /session-required');expect(ops).toEqual([]);
});
it.each(['home-nav','home-empty','roster-nav'] as const)('follows the authored %s entry into the one create form and reopens the exact empty roster',async entry=>{
  if(entry==='roster-nav'){
    teams.push({id:A,name:'既存',participantId:null,creationRequestId:A});rows.set(A,[]);await goRoster(A);
  }else await goHome();
  const zone=entry==='home-empty'?'.aw-surface':'nav';
  const link=[...box.querySelectorAll<HTMLAnchorElement>(zone+' a')].find(a=>a.textContent==='チームを作成')!;
  let intent='';
  link.addEventListener('click',e=>{e.preventDefault();intent=link.getAttribute('href')!;},{once:true});
  await act(async()=>link.click());
  const url=new URL(intent,'https://example.invalid');expect(url.pathname).toBe('/teams/new');
  expect(url.searchParams.get('fromTeam')).toBe(entry==='roster-nav'?A:null);
  await goCreate(url.searchParams.get('fromTeam')??undefined);await fill('追加練習');await click('作成する');
  const created=entry==='roster-nav'?B:A;
  expect(nav.replace).toHaveBeenCalledExactlyOnceWith('/teams/'+created);await goRoster(created);
  expect(box.textContent).toContain('追加練習');expect(box.textContent).toContain('参加者 0名');
  expect(ops.filter(c=>c.op==='team-create')).toHaveLength(1);
});
it('does not submit blank input or write while cancelling back to the same roster',async()=>{
  await goCreate(A);await fill('   ');
  const submit=box.querySelector<HTMLButtonElement>('button[type=submit]')!;
  expect(submit.disabled).toBe(true);expect(href('キャンセル')).toBe('/teams/'+A);expect(ops).toEqual([]);
});
it('retains an ambiguous participant operation across a revisit and verifies the exact receipt without a second add',async()=>{
  teams.push({id:A,name:'朝練',participantId:null,creationRequestId:A});rows.set(A,[]);
  loseAddResponse=true;await goRoster(A);await fill('合成参加者');await click('追加する');
  expect(box.querySelector('[role=alert]')).not.toBeNull();
  await goHome();await goRoster(A);expect(box.querySelector('input')?.value).toBe('合成参加者');
  await click('結果を確認');expect(box.textContent).toContain('保存を確認しました。');
  expect(ops.filter(o=>o.op==='participant-add')).toHaveLength(1);
  expect(ops.filter(o=>o.op==='participant-result')).toHaveLength(1);
});
it('confirms a 51st distinct participant by receipt without claiming it is on the first roster page',async()=>{
  teams.push({id:A,name:'大きいチーム',participantId:null,creationRequestId:A});
  rows.set(A,Array.from({length:50},(_,i)=>({participant_id:'11111111-1111-4111-8111-'+String(i+1).padStart(12,'0'),name:'テスト'+i,date_of_birth:null,grade:null,group_ids:[]})));
  await goRoster(A);await fill('51件目の合成参加者');await click('追加する');
  expect(box.textContent).toContain('保存を確認しました。');expect(rows.get(A)).toHaveLength(51);
  await goRoster(A);expect(box.querySelectorAll('.aw-roster li')).toHaveLength(50);
  expect(box.textContent).toContain('表示中の参加者 50名');expect(box.textContent).not.toContain('51件目の合成参加者');
  expect(ops.filter(o=>o.op==='participant-add')).toHaveLength(1);
});
it('pre-write team-list failure preserves the name and authorizes only explicit retry of the same operation',async()=>{
  await goCreate();await fill('再試行チーム');failingRead='teams';await click('作成する');
  expect(ops.filter(o=>o.op==='team-create')).toHaveLength(0);
  expect(box.querySelector('[role=alert]')?.textContent).toContain('送信していません');
  expect(box.querySelector('input')?.value).toBe('再試行チーム');
  const key='attendance-clean:w1:test-account:create';
  const draft=JSON.parse(sessionStorage.getItem(key)!);
  expect(draft.notSent).toBe(true);
  failingRead=null;await goHome();await goCreate();
  expect(box.querySelector('input')?.value).toBe('再試行チーム');
  expect(box.textContent).not.toContain('結果を確認');
  expect(ops.filter(o=>o.op==='team-create')).toHaveLength(0);
  await click('もう一度作成する');
  expect(ops.filter(o=>o.op==='team-create').map(o=>o.data.requestId)).toEqual([draft.id]);
  expect(sessionStorage.getItem(key)).toBeNull();
});
it('pre-write participant connection failure retains the input and retries exactly once when the user chooses',async()=>{
  teams.push({id:A,name:'既存',participantId:null,creationRequestId:A});rows.set(A,[]);
  await goRoster(A);await fill('再試行氏名');vi.mocked(createClient).mockRejectedValueOnce(new Error('synthetic connection unavailable'));
  await click('追加する');expect(rows.get(A)).toHaveLength(0);expect(ops.filter(o=>o.op==='participant-add')).toHaveLength(0);
  expect(box.querySelector('[role=alert]')?.textContent).toContain('送信していません');
  expect(box.querySelector('input')?.value).toBe('再試行氏名');
  const key='attendance-clean:w1:test-account:add:'+A;
  const draft=JSON.parse(sessionStorage.getItem(key)!);expect(draft.notSent).toBe(true);
  await click('もう一度追加する');expect(ops.filter(o=>o.op==='participant-add').map(o=>o.data.requestId)).toEqual([draft.id]);
  expect(rows.get(A)).toHaveLength(1);
});
it('pre-send local operation recording failure describes the available retry, without calling the server',async()=>{
  await goCreate();await fill('記録失敗チーム');
  const store=vi.spyOn(Storage.prototype,'setItem').mockImplementationOnce(()=>{throw new Error('synthetic storage unavailable');});
  try {
    await click('作成する');expect(ops).toEqual([]);
    expect(box.querySelector('[role=alert]')?.textContent).toContain('送信していません');
    expect(box.querySelector('input')?.value).toBe('記録失敗チーム');
    expect(box.textContent).not.toContain('結果を確認');
    await click('作成する');expect(ops.filter(o=>o.op==='team-create')).toHaveLength(1);
  } finally {store.mockRestore();}
});
it.each(['team-create','participant-add'] as const)('does not classify ambiguous RPC failure without a receipt as not-sent (%s)',async op=>{
  if(op==='team-create') await goCreate();else{teams.push({id:A,name:'既存',participantId:null,creationRequestId:A});rows.set(A,[]);await goRoster(A);}
  const input=op==='team-create'?'不明チーム':'不明氏名';
  await fill(input);failingRead=op;await click(op==='team-create'?'作成する':'追加する');
  expect(ops.filter(o=>o.op===op)).toHaveLength(1);expect(box.querySelector('[role=alert]')?.textContent).toContain('再送せず');
  const key=op==='team-create'?'attendance-clean:w1:test-account:create':'attendance-clean:w1:test-account:add:'+A;
  expect(JSON.parse(sessionStorage.getItem(key)!).notSent).toBeUndefined();
  await click('結果を確認');expect(ops.filter(o=>o.op===op)).toHaveLength(1);expect(box.querySelector('[role=alert]')?.textContent).toContain('再送せず');
  expect(box.querySelector('input')?.value).toBe(input);expect(nav.replace).not.toHaveBeenCalled();expect(nav.refresh).not.toHaveBeenCalled();
});
it('retains input after a definitive name rejection and permits a distinct corrected submission',async()=>{
  teams.push({id:A,name:'既存名',participantId:null,creationRequestId:A});rows.set(A,[]);
  await goCreate();await fill('既存名');await click('作成する');
  expect(ops.filter(o=>o.op==='team-create')).toHaveLength(0);expect(box.querySelector('input')?.value).toBe('既存名');
  expect(box.querySelector('[role=alert]')?.textContent).toContain('同じ名前');expect(box.querySelector('input')?.disabled).toBe(false);
  await fill('別名');await click('作成する');expect(ops.filter(o=>o.op==='team-create')).toHaveLength(1);
});
it('does not convert a confirmed save into an unknown save if the refresh invocation fails',async()=>{
  teams.push({id:A,name:'既存',participantId:null,creationRequestId:A});rows.set(A,[]);
  await goRoster(A);await fill('保存済氏名');nav.refresh.mockImplementationOnce(()=>{throw Error('synthetic refresh failed');});
  await click('追加する');
  expect(box.querySelector('[role=alert]')?.textContent).toContain('保存済みですが');
  expect(box.textContent).not.toContain('結果を確認');
  expect(ops.filter(o=>o.op==='participant-add')).toHaveLength(1);expect(rows.get(A)).toHaveLength(1);
  expect(sessionStorage.getItem('attendance-clean:w1:test-account:add:'+A)).toBeNull();
});
