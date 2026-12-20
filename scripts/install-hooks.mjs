// Runs on npm install (the prepare script) to install the git hooks from lefthook.yml.
// A copy of the project without a .git folder has no hooks to install, so it's skipped there.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (!existsSync('.git')) process.exit(0);

const result = spawnSync('lefthook install', { shell: true, stdio: 'inherit' });
process.exit(result.status ?? 1);
