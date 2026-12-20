// Claude Code Stop hook: when the agent finishes a turn, runs `npm run check:quick`. If it fails, the output of
// the failed steps goes back to the agent to fix. The hook blocks once per turn: when the agent is already
// continuing because of this hook (stop_hook_active), it lets the stop through, so it can't loop forever.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Output kept for each failed step, so one long test log can't push out the errors above it.
const MAX_CHARS_PER_STEP = 6000;
// run-all.mjs prints this header before each step's output.
const STEP_START = /^(?==== npm run )/m;
const SUMMARY_HEADER = '=== Summary ===';

const input = JSON.parse(readFileSync(0, 'utf8'));
if (input.stop_hook_active) process.exit(0);

const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const result = spawnSync('npm run check:quick 2>&1', {
  cwd: projectDir,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 256 * 1024 * 1024,
  env: { ...process.env, NO_COLOR: '1' },
});
if (result.status === 0) process.exit(0);

const reason = `npm run check:quick failed. Fix the problems below, then finish the turn again.\n\n${failureReport(result.stdout)}`;
console.log(JSON.stringify({ decision: 'block', reason }));

// run-all.mjs ends with a summary that has a FAILED line for each step that failed. Keep only those steps.
function failureReport(output = '') {
  const failedSteps = [...output.matchAll(/^FAILED\s+npm run (\S+)$/gm)].map(([, step]) => step);
  const failedSections = output
    .split(STEP_START)
    .filter((section) => failedSteps.some((step) => section.startsWith(`=== npm run ${step} ===`)));
  if (failedSections.length === 0) return keepTail(output);

  const summaryStart = output.lastIndexOf(SUMMARY_HEADER);
  return [...failedSections.map(keepTail), output.slice(summaryStart)].join('\n');
}

function keepTail(text) {
  if (text.length <= MAX_CHARS_PER_STEP) return text;
  return `...(earlier output cut)\n${text.slice(-MAX_CHARS_PER_STEP)}`;
}
