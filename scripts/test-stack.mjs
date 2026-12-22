// npm run test-stack: the fake sign-in server, the backend on the test database and the frontend, on the ports the
// end-to-end tests use (spec 2.8). ui-check and a manual look at the app use it, so the data and sign-in are the test ones.
// The e2e tests start their own copies, so stop this first if a test run is needed. Written in Node like dev.mjs.
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frontend = path.join(root, 'frontend');

// The same values as e2e/account.ts. Kept here so this script doesn't need the TypeScript build.
const SUPABASE_PORT = 8790;
const BACKEND_PORT = 8001;
const FRONTEND_PORT = 5174;
const PUBLISHABLE_KEY = 'sb_publishable_e2e';
const SUPABASE_URL = `http://127.0.0.1:${SUPABASE_PORT}`;
const ACCOUNT = { email: 'sam@team.example', password: 'test-only-password' };
const TEST_ENV = {
  ...process.env,
  DATABASE_URL: 'sqlite:///data/test.db',
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
  ACCOUNTABLE_TIME_ZONE: 'Pacific/Auckland',
  ACCOUNTABLE_API_TARGET: `http://127.0.0.1:${BACKEND_PORT}`,
  VITE_SUPABASE_URL: SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
};

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

const sync = spawnSync('uv', ['sync'], { cwd: root, env: TEST_ENV, stdio: 'inherit' });
if (sync.error?.code === 'ENOENT') fail("uv isn't installed. Install it first; docs/STATUS.md has the steps.");
if (sync.status !== 0) fail('uv sync failed.');

const require = createRequire(path.join(frontend, 'package.json'));
const viteBin = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');

const children = [
  spawn('uv', ['run', 'python', 'e2e/fake-supabase.py', String(SUPABASE_PORT)], {
    cwd: root,
    env: TEST_ENV,
    stdio: 'inherit',
  }),
  spawn('uv', ['run', 'uvicorn', 'backend.main:app', '--port', String(BACKEND_PORT)], {
    cwd: root,
    env: TEST_ENV,
    stdio: 'inherit',
  }),
  spawn(process.execPath, [viteBin, '--port', String(FRONTEND_PORT), '--strictPort'], {
    cwd: frontend,
    env: TEST_ENV,
    stdio: 'inherit',
  }),
];

console.log(
  `\nTest stack: http://localhost:${FRONTEND_PORT}   Backend: http://localhost:${BACKEND_PORT}   Sign-in: ${ACCOUNT.email} / ${ACCOUNT.password}\n`,
);

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (!child.killed) child.kill();
  setTimeout(() => process.exit(code), 300);
}

for (const child of children) {
  child.on('exit', (code) => stop(code ?? 0));
  child.on('error', (error) => {
    console.error(error.message);
    stop(1);
  });
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
