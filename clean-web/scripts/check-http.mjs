import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import assert from 'node:assert/strict';
import {setTimeout as pause} from 'node:timers/promises';
const reservation=createServer();
await new Promise((r,j)=>reservation.once('error',j).listen(0,'127.0.0.1',r));
const port=reservation.address().port;
await new Promise(r=>reservation.close(r));
// Next canonicalizes a numeric IPv4 loopback URL to localhost in redirects.
// Use the same canonical origin for the whole check; bind IPv4 loopback only.
const origin='http://localhost:'+port;
const env={PATH:process.env.PATH,HOME:'/tmp',TMPDIR:'/tmp',CI:'1',NEXT_TELEMETRY_DISABLED:'1',NODE_ENV:'production',NEXT_PUBLIC_BASE_URL:origin,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:9',GAS_MAIL_APP_URL:'http://127.0.0.1:9',GOOGLE_CLIENT_EMAIL:'synthetic@example.invalid'};
for(const key of ['NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','NEXT_PUBLIC_VAPID_PUBLIC_KEY','VAPID_PRIVATE_KEY','GAS_API_TOKEN','GOOGLE_PRIVATE_KEY','GOOGLE_DRIVE_FOLDER_ID','NEXT_PUBLIC_TURNSTILE_SITE_KEY','TURNSTILE_SECRET_KEY','TOKEN_SECRET','SESSION_SECRET']) env[key]='synthetic-unused-value-at-least-32-characters';
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','clean-web','--hostname','127.0.0.1','--port',String(port)],{cwd:process.cwd(),env,stdio:['ignore','pipe','pipe']});
let ready=false;child.stdout.on('data',b=>{if(String(b).includes('Ready in'))ready=true;});child.stderr.resume();
try {
  for(let i=0;i<100&&!ready&&child.exitCode===null;i++)await pause(100);
  assert(ready,'local server not ready');
  for(const path of ['/teams/new','/teams/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']){
    const res=await fetch(origin+path,{redirect:'manual'});assert([302,303,307,308].includes(res.status));
    const redirect=new URL(res.headers.get('location'),origin);assert.equal(redirect.origin,origin);assert.equal(redirect.pathname,'/login');assert.equal(redirect.searchParams.get('next'),path);
    console.log('GET '+path+' → '+res.status+' /login (intended path preserved by middleware)');await res.body?.cancel();
  }
  const res=await fetch(origin+'/login',{redirect:'manual'});assert.equal(res.status,200);await res.body?.cancel();
  console.log('GET /login → 200. No browser resources, external requests, credentials, POSTs, or login attempts by the client.');
} finally {child.kill('SIGTERM');}
