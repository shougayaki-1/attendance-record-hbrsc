import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';

const image = 'public.ecr.aws/supabase/postgres:17.6.1.139';
const cluster = '/tmp/ordinary';
const database = 'attendance_synthetic';

function docker(args: string[], input = ''): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile('docker', ['--host', 'unix:///var/run/docker.sock', ...args], {
      env: {PATH: process.env.PATH, NODE_ENV: 'test'}, encoding: 'utf8', timeout: 30_000, maxBuffer: 4 * 1024 * 1024,
    }, (error, stdout, stderr) => {
      if (error) reject(new Error(stderr.trim() || error.message));
      else resolve(stdout.trim());
    });
    child.stdin?.on('error', reject);
    child.stdin?.end(input);
  });
}

export type LocalSql = (statement: string, params?: Record<string, string>) => Promise<string>;

// No host paths, ports, connection strings, existing container IDs or DB URLs.
// Each call owns exactly one disposable, short-lived container and a fresh tmpfs.
export async function emptyDatabase() {
  const id = await docker([
    'run', '--pull=never', '--network=none', '--detach', '--rm', '--init',
    '--read-only', '--tmpfs', '/tmp:size=256m', '--memory=768m', '--cpus=1',
    '--user', 'postgres', '--entrypoint', '/bin/sh', image, '-ec', 'exec sleep 300',
  ]);
  if (!/^[a-f0-9]{64}$/.test(id)) throw Error('新しい隔離DBを識別できません。');
  const run = (...args: string[]) => docker(['exec', id, ...args]);
  const control = (action: 'start' | 'restart' | 'stop') => run(
    'pg_ctl', '-D', cluster, '-w', '-t', '15', '-l', '/tmp/ordinary.log',
    ...(action === 'start' ? ['-o', '-c listen_addresses= -k ' + cluster] : []), action,
  );
  const sql: LocalSql = (statement, params = {}) => docker([
    'exec', '-i', id, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster, '-d', database,
    ...Object.entries(params).flatMap(([name, value]) => ['-v', name + '=' + value]),
  ], "SET TIME ZONE 'UTC'; SET search_path = attendance_v2_review, pg_catalog;\n" + statement + '\n');

  const stop = () => docker(['stop', '--timeout', '2', id]);
  try {
    await run('initdb', '--no-instructions', '--locale=C', '-E', 'UTF8', '-D', cluster);
    await control('start');
    await run('createdb', '-h', cluster, database);
    const empty = await sql(`
      SELECT current_database() = 'attendance_synthetic'
         AND NOT EXISTS (SELECT FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema'))
         AND to_regnamespace('attendance_v2_review') IS NULL;
    `);
    if (empty !== 't') throw Error('空の隔離DBを確認できません。');
    for (const file of ['docs/db-review/attendance-v2-core.sql', 'scripts/attendance-local/answers.sql',
      'scripts/attendance-local/reads.sql']) {
      await sql(readFileSync(file, 'utf8'));
    }
    return {
      sql,
      async restart() {
        const before = await sql('SELECT pg_postmaster_start_time();');
        await control('restart');
        if (before === await sql('SELECT pg_postmaster_start_time();')) throw Error('DBが再起動していません。');
      },
      async close() {
        try { await control('stop'); } finally { await stop(); }
      },
    };
  } catch (error) {
    await stop();
    throw error;
  }
}
