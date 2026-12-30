import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const target = process.argv[2];
const modes = { build: ['next/dist/bin/next','build'], serve: ['next/dist/bin/next','start','--hostname','127.0.0.1','--port','4013'], test: ['vitest/vitest.mjs','run'], types: ['typescript/bin/tsc','--noEmit','--incremental','false'] };
if (!Object.hasOwn(modes, target)) throw new Error('Use build, serve, test or types.');
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR || '/tmp',
  CI: '1', NEXT_TELEMETRY_DISABLED: '1',
  NEXT_FONT_GOOGLE_MOCKED_RESPONSES: resolve(root,'scripts/perf/font-fixture.cjs'),
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:9', NEXT_PUBLIC_BASE_URL: 'http://127.0.0.1:4013',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'synthetic-unused', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-unused',
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'synthetic-unused', VAPID_PRIVATE_KEY: 'synthetic-unused',
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'synthetic-unused', TURNSTILE_SECRET_KEY: 'synthetic-unused',
  GAS_MAIL_APP_URL: 'http://127.0.0.1:9', GAS_API_TOKEN: 'synthetic-unused',
  GOOGLE_CLIENT_EMAIL: 'synthetic@example.invalid', GOOGLE_PRIVATE_KEY: 'synthetic-unused', GOOGLE_DRIVE_FOLDER_ID: 'synthetic-unused',
  TOKEN_SECRET: 'synthetic-unused-value-at-least-32-characters', SESSION_SECRET: 'synthetic-unused-value-at-least-32-characters',
};
const [module,...args]=modes[target];
const child=spawn(process.execPath,[resolve(root,'node_modules',module),...args,...process.argv.slice(3)],{cwd:root,env,stdio:'inherit'});
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
child.on('exit',(status,signal)=>{process.exitCode=status??(signal==='SIGINT'?130:1)});
child.on('error',(error)=>{console.error(error.message);process.exitCode=1});
