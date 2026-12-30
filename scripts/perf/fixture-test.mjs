import assert from 'node:assert/strict';
import { COHORTS, cohort } from './fixtures.mjs';
for (const spec of COHORTS) {
  const data = cohort(spec);
  assert.equal(data.participants.length, spec.participants);
  assert.equal(data.events.length, spec.occurrences);
  assert.equal(new Set(data.participants.map(p=>p.id)).size, spec.participants);
  assert.equal(data.participants.filter(p=>p.familyId==='synthetic-siblings').length,2);
  for (const evt of data.events) {
    assert.equal(evt.targetIds.length,new Set(evt.targetIds).size);
    assert.deepEqual(evt.targetIds,data.participants.filter(p=>p.grade===6||p.groups.includes('GK')).map(p=>p.id));
  }
}
console.log('Synthetic cohort construction: 3/3, read-only.');
