/** CI/local orchestration: same local fixture workspace, no external services. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync,spawn } from 'node:child_process';
import { createReadStream,statSync } from 'node:fs';
import { createServer } from 'node:http';
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const temp=mkdtempSync(join(tmpdir(),'attendance-perf-workspace-'));
const build=join(temp,'browser');
const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR||'/tmp',CI:'1'};
function sync(command,args) {
  const r=spawnSync(command,args,{cwd:root,env,stdio:'inherit'});
  if(r.error)throw r.error;
  if(r.status!==0)throw Error('Synthetic workspace check failed.');
}
function bundle(source,file){sync(resolve(root,'node_modules/.bin/esbuild'),[source,'--bundle','--platform=node','--format=cjs',`--outfile=${file}`]);}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
let server;
try {
  const file=join(temp,'measure.cjs');bundle('scripts/perf/workspace-measure.ts',file);sync(process.execPath,[file]);
  const fixtures=join(temp,'fixtures.cjs');bundle('scripts/perf/workspace-fixtures.ts',fixtures);sync(process.execPath,[fixtures,temp]);
  sync(resolve(root,'node_modules/.bin/vite'),['build','--config','scripts/attendance-preview/integration/vite.config.ts','--outDir',build]);
  // Fixed root: only serve artifacts of this isolated build; no project or home files.
  server=createServer((req,res)=>{
    const requested=new URL(req.url||'/','http://127.0.0.1').pathname;
    const target=resolve(build,'.'+decodeURIComponent(requested));
    if(!target.startsWith(build+'/')){res.writeHead(404).end();return;}
    try {
      const file=statSync(target);if(!file.isFile())throw Error('not a file');
      res.writeHead(200,{'content-type':types[extname(target)]||'application/octet-stream','content-length':file.size});
      createReadStream(target).pipe(res);
    }catch{res.writeHead(404).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const base=`http://127.0.0.1:${server.address().port}/scripts/attendance-preview/integration/index.html`;
  await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['scripts/perf/workspace-browser.mjs',temp,base],{cwd:root,env,stdio:'inherit'});
    child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error('Synthetic browser measurement failed.')));
  });
} finally {
  if(server)await new Promise(resolve=>server.close(resolve));
  rmSync(temp,{recursive:true,force:true});
}
