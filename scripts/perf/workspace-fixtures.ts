import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { WORKSPACE_COHORTS, buildWorkspaceCohort } from './workspace-cohort';
import { newWorkspace } from '@/features/attendance-integration/workspace-store';
const target=process.argv[2];
if(!target)throw new Error('Specify a caller-owned temporary directory.');
for(const spec of WORKSPACE_COHORTS) {
  const state=buildWorkspaceCohort(spec);
  writeFileSync(join(target,`${spec.id}.json`),JSON.stringify({...newWorkspace(),...state,revision:1}),{flag:'wx',mode:0o600});
}
