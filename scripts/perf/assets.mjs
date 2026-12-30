import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const build = JSON.parse(readFileSync('.next/app-build-manifest.json', 'utf8')).pages;
const base = JSON.parse(readFileSync('.next/build-manifest.json', 'utf8')).rootMainFiles || [];
function measureRoute(route) {
    if (!Array.isArray(build[route])) return { state: 'unmeasured', reason: 'route missing' };
    const layout = Object.entries(build).filter(([name]) => name.endsWith('/layout') && (name === '/layout' || route.startsWith(name.slice(0,-6)))).flatMap(([,files])=>files);
    const files = [...new Set([...base,...layout,...build[route]].filter((file)=>file.endsWith('.js')))];
    return { state:'measured-build-manifest', chunks: files.length, bytesGzip: files.reduce((sum,file)=>sum+gzipSync(readFileSync(resolve('.next',file))).length,0) };
}
const worker = readFileSync('public/sw.js','utf8');
const urls = [...new Set([...worker.matchAll(/url:"([^"]+)",revision:/g)].map(match=>match[1]))];
if (!urls.length) throw new Error('No supported generated SW manifest entries; cannot treat as a zero-byte result.');
function assetPath(url) {
    const decoded = decodeURIComponent(url);
    if (decoded.startsWith('/_next/')) return resolve('.next',decoded.slice(7));
    if (decoded.startsWith('/')) return resolve('public',decoded.slice(1));
    throw new Error('Unknown manifest entry type; cannot measure.');
}
const route = Object.fromEntries(['/page','/events/page','/events/[id]/page','/login/page'].map(r=>[r,measureRoute(r)]));
const precache = { state:'measured-build-manifest', count:urls.length, bytes:urls.reduce((sum,url)=>sum+statSync(assetPath(url)).size,0), urls };
const budgets = [
    {name:'home-gzip',value:route['/page'].bytesGzip,first:350*1024,next:250*1024},
    {name:'detail-gzip',value:route['/events/[id]/page'].bytesGzip,first:400*1024,next:300*1024},
    {name:'precache',value:precache.bytes,first:3*1024*1024,next:1024*1024},
].map(budget=>({...budget,firstState:budget.value===undefined?'unmeasured':budget.value<=budget.first?'pass':'over-budget',nextState:budget.value===undefined?'unmeasured':budget.value<=budget.next?'pass':'over-budget'}));
console.log(JSON.stringify({
    revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    dirty:execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()!=='',
    node:process.version,platform:process.platform,arch:process.arch,
    route,precache,budgets,
    unmeasured:['authenticated-home-ui','authenticated-detail-ui','save-latency','auth-db-http','sql','LCP','INP','CLS'],
},null,2));
if(process.argv.includes('--enforce') && budgets.some(b=>b.firstState!=='pass')) process.exitCode=1;
