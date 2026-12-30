import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TeamStaffEditor } from '../../../src/features/attendance-preview/team-staff/TeamStaffEditor';
import { createSyntheticAttendanceModel } from '../../../src/lib/attendance-web/synthetic-model';
import { domainFixture } from '../../../src/lib/attendance-web/synthetic-fixture';

const seed = domainFixture();
const model = createSyntheticAttendanceModel(seed);
function App() {
  const [teamId, setTeamId] = useState(seed.teams[0]!.id);
  return <main>
    <header>
      <p>合成データ・開発プレビュー（通信・実データなし）</p>
      <label>チーム <select aria-label="チーム" value={teamId} onChange={event => setTeamId(event.target.value)}>
        {seed.teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
      </select></label>
    </header>
    <TeamStaffEditor teamId={teamId} model={model} />
  </main>;
}
const element = document.getElementById('root');
if (!element) throw new Error('合成プレビューの表示先がありません');
createRoot(element).render(<React.StrictMode><App /></React.StrictMode>);
