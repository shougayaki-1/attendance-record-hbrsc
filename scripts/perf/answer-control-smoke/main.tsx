import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AnswerControl} from '@/features/attendance-navigation/AnswerControl';
import type {AnswerDisplayValue} from '@/features/attendance-navigation/answer-display';
import '@/app/globals.css';
const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
function App(){
 const [observed,setObserved]=useState({status:'undecided',note:''});
 const [stored,setStored]=useState(observed);
 const [count,setCount]=useState(0);
 const [readCount,setReadCount]=useState(0);
 const [fail,setFail]=useState(false);
 const [key,setKey]=useState(0);
 async function save(value:AnswerDisplayValue) {
   setCount(old=>old+1);
   await delay(250);
   if(fail){setFail(false);throw Error('架空の未確定');}
   setStored(value);
   // Simulate the old void action result, followed independently by the route readback.
   setTimeout(()=>{setObserved(value);setReadCount(old=>old+1);},450);
 }
 return <main className="mx-auto max-w-xl p-4 space-y-3"><h1>架空の回答</h1><p>実サービスに接続しない部品試験</p><p>保存要求 {count}回・読戻し {readCount}回</p>
   <button type="button" className="border rounded-md min-h-11 px-3" onClick={()=>setFail(true)}>次の保存結果を不明にする</button>
   <AnswerControl key={key} initialStatus={observed.status} initialNote={observed.note} onSave={save} onReadAgain={()=>{setObserved(stored);setKey(old=>old+1);setReadCount(old=>old+1);}}/>
 </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
