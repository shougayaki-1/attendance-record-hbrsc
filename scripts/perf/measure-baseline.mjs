// Baseline-compatible build-manifest accounting, for comparison with older commits.
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
// Deliberately does not use a live endpoint. Source of comparison is a completed build artifact.
const manifest=JSON.parse(readFileSync('.next/app-build-manifest.json','utf8')).pages;
const routes=['/page','/events/page','/events/[id]/page','/login/page'];
const routeBytes=Object.fromEntries(routes.map(route=>{
  const files=new Set([...manifest['/layout'],...manifest[route]].filter(f=>f.endsWith('.js')));
  return [route,[...files].reduce((sum,f)=>sum+gzipSync(readFileSync('.next/'+f)).length,0)];
}));
const urls=[...new Set([...readFileSync('public/sw.js','utf8').matchAll(/url:"([^"]+)",revision:/g)].map(match=>match[1]))];
if(!urls.length) throw new Error('Manifest parse empty');
const bytes=urls.reduce((sum,url)=>sum+statSync(url.startsWith('/_next/')?'.next/'+decodeURIComponent(url.slice(7)):'public'+decodeURIComponent(url)).size,0);
console.log(JSON.stringify({routeBytes,precacheCount:urls.length,precacheBytes:bytes},null,2));
