import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PersistedFamilyScreen } from '../../src/features/attendance-preview/family/PersistedFamilyScreen';
import { createWorkspaceStore, type WorkspaceStorage } from '../../src/features/attendance-integration/workspace-store';
import { makeTenPersonRoster } from '../../src/features/attendance-roster/fixtures';
import { eventWorkspaceCommand } from '../../src/features/attendance-preview/events/persisted';
import { sampleDraft } from '../../src/features/attendance-preview/events/fixtures';
import { familyWorkspaceCommand } from '../../src/features/attendance-preview/family/persisted-family';
import '../../src/app/globals.css';

// Isolated separate key for this fixture, not the shared-shell user's working fixture.
const key='attendance-family-smoke-fixture-v1';
const storage:WorkspaceStorage={read:()=>localStorage.getItem(key),write:json=>localStorage.setItem(key,json)};
function App(){
  const [store]=useState(()=>createWorkspaceStore(storage));
  const seed=()=>{
    if(store.getSnapshot().roster)return;
    const roster=makeTenPersonRoster();roster.team.shareApprovalRequired=true;
    store.update(0,s=>({...s,roster,selectedTeamId:roster.team.id}));
    familyWorkspaceCommand(store,store.getSnapshot().revision,{kind:'link-sample-self',participantId:'P1'});
    familyWorkspaceCommand(store,store.getSnapshot().revision,{kind:'link-sample-parent',participantId:'P2'});
    eventWorkspaceCommand(store,store.getSnapshot().revision,{kind:'publish',draft:{...sampleDraft(roster.team,'PRACTICE'),title:'合成練習',targetPlan:{mode:'all'},audience:'team-all'}});
    eventWorkspaceCommand(store,store.getSnapshot().revision,{kind:'publish',draft:{...sampleDraft(roster.team,'TOURNAMENT'),title:'合成大会',targetPlan:{mode:'fixed',participantIds:['P2']},targetMode:'fixed',audience:'team-all'}});
  };
  return <><div style={{maxWidth:1150,margin:'12px auto',padding:12}}><button type="button" onClick={seed}>固定S01試験例を用意</button></div><PersistedFamilyScreen store={store}/></>;
}
createRoot(document.getElementById('root')!).render(<App/>);
