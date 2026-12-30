// Isolated ordinary synthetic checks; no server, network, authentication, or production data.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const temp = mkdtempSync(resolve(tmpdir(), 'attendance-synthetic-process-'));
const bundle = resolve(temp,'fixture.cjs');
const file = resolve(temp,'workspace.json');
const env = { PATH:process.env.PATH, HOME:process.env.HOME, TMPDIR:process.env.TMPDIR || '/tmp' };
function run(command,args) {
  const result=spawnSync(command,args,{cwd:root,env,stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error('Synthetic process check failed.');
}
try {
  run(resolve(root,'node_modules/.bin/esbuild'),['scripts/attendance-preview/persistence/reopen-fixture.ts','--bundle','--platform=node','--format=cjs','--outfile='+bundle]);
  run(process.execPath,[bundle,'write',file]);
  run(process.execPath,[bundle,'read',file]);
} finally { rmSync(temp,{recursive:true,force:true}); }
