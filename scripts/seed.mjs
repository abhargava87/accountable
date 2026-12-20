// npm run seed: reset the database to the sample data, in place. The app can keep running.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const child = spawn('uv', ['run', 'python', '-m', 'backend.seed'], { cwd: root, env: process.env, stdio: 'inherit' });

child.on('error', (error) => {
  console.error(
    error.code === 'ENOENT' ? "uv isn't installed. Install it first; docs/STATUS.md has the steps." : error.message,
  );
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 1));
