// Runs the npm scripts named on the command line, one after another, for npm test and npm run check.
// A script that fails doesn't stop the rest, so one run shows every failure. Exits 1 if any script failed.
// Written in Node so it behaves the same on Mac, Linux and Windows, like dev.mjs.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scripts = process.argv.slice(2);

if (scripts.length === 0) {
  console.error('Usage: node scripts/run-all.mjs <npm script> [more npm scripts]');
  process.exit(2);
}

const failed = [];
for (const script of scripts) {
  console.log(`\n=== npm run ${script} ===\n`);
  const result = spawnSync(`npm run ${script}`, { cwd: root, stdio: 'inherit', shell: true });
  // A null status means the script was killed or didn't start, so it counts as a failure.
  if (result.status !== 0) failed.push(script);
}

console.log('\n=== Summary ===\n');
for (const script of scripts) console.log(`${failed.includes(script) ? 'FAILED' : 'passed'}  npm run ${script}`);

if (failed.length > 0) {
  console.error(`\n${failed.length} of ${scripts.length} test scripts failed.\n`);
  process.exit(1);
}
console.log(`\nAll ${scripts.length} test scripts passed.\n`);
