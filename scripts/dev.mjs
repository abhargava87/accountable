// npm run dev: sync the Python environment, then start the backend and the frontend together.
// Written in Node so it behaves the same on Mac, Linux and Windows.
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frontend = path.join(root, 'frontend');
const backendPort = process.env.ACCOUNTABLE_BACKEND_PORT ?? '8000';
const frontendPort = process.env.ACCOUNTABLE_FRONTEND_PORT ?? '5173';
const env = {
  ...process.env,
  ACCOUNTABLE_BACKEND_PORT: backendPort,
  ACCOUNTABLE_API_TARGET: process.env.ACCOUNTABLE_API_TARGET ?? `http://127.0.0.1:${backendPort}`,
};

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

const sync = spawnSync('uv', ['sync'], { cwd: root, env, stdio: 'inherit' });
if (sync.error?.code === 'ENOENT') fail("uv isn't installed. Install it first; docs/STATUS.md has the steps.");
if (sync.status !== 0) fail('uv sync failed.');

// Vite's own entry point, so no shell is needed to start it.
const require = createRequire(path.join(frontend, 'package.json'));
const viteBin = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');

const children = [
  spawn('uv', ['run', 'uvicorn', 'backend.main:app', '--port', backendPort], { cwd: root, env, stdio: 'inherit' }),
  spawn(process.execPath, [viteBin, '--port', frontendPort, '--strictPort'], { cwd: frontend, env, stdio: 'inherit' }),
];

console.log(`\nBackend: http://localhost:${backendPort}   Open the app: http://localhost:${frontendPort}\n`);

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
