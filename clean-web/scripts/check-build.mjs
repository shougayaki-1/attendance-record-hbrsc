import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const file=(p)=>fileURLToPath(new URL('../'+p,import.meta.url));
const routes=JSON.parse(readFileSync(file('.next/server/app-paths-manifest.json'),'utf8'));
for(const route of ['/(work)/page','/(work)/teams/new/page','/(work)/teams/[teamId]/page','/login/page','/auth/callback/route','/reset-password/page','/session-required/page','/terms/page','/privacy/page']) {
  assert(Object.hasOwn(routes,route),'Missing route '+route);
}
const business=Object.keys(routes).filter(r=>r.startsWith('/(work)/')).sort();
assert.deepEqual(business,['/(work)/page','/(work)/teams/[teamId]/page','/(work)/teams/new/page']);
assert(!Object.keys(routes).some(r=>r.startsWith('/attendance-next')||r.startsWith('/events')||r.startsWith('/teams/create')));
for(const p of ['app/layout.tsx','app/(work)/layout.tsx','app/(work)/page.tsx','app/(work)/teams/new/page.tsx','app/(work)/teams/[teamId]/page.tsx','ui/navigation.tsx']) {
  assert(!/(AppLayout|AppShell|SidebarContent|MobileNav|CreateTeamWizard|MobileCreateFab|RealtimeTracker|getLayoutData|attendance-next\/workspace)/.test(readFileSync(file(p),'utf8')),p);
}
assert(!existsSync(file('public/sw.js')));
console.log('Clean build contains only the three W1 business routes; no legacy routes, shell wiring or service worker.');
