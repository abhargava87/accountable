// npm start: run the built app the way Render runs it (spec 2.8). The backend serves the API and the built frontend
// from frontend/dist, so run `npm run build` first. It listens on PORT, which Render sets, or 8000 on this computer.
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = process.env.PORT ?? '8000';

const sync = spawnSync('uv', ['sync'], { cwd: root, stdio: 'inherit' });
if (sync.error?.code === 'ENOENT') {
  console.error("uv isn't installed. Install it first; docs/STATUS.md has the steps.");
  process.exit(1);
}
if (sync.status !== 0) process.exit(1);

const child = spawn('uv', ['run', 'uvicorn', 'backend.main:app', '--host', '0.0.0.0', '--port', port], {
  cwd: root,
  env: process.env,
  stdio: 'inherit',
});
child.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 1));
process.on('SIGINT', () => child.kill());
process.on('SIGTERM', () => child.kill());
