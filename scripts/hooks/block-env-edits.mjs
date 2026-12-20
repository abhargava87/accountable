// Claude Code PreToolUse hook: stops the agent from editing a .env file. It covers the file tools and
// shell commands that write to a .env file, such as `echo X >> .env`. Exit code 2 blocks the call,
// and the message on stderr goes back to the agent.
import { readFileSync } from 'node:fs';

const FILE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
// .env, .env.local and so on. .env.example is a template the repo commits, so it isn't blocked.
const ENV_FILE = /(^|\/)\.env(\.(?!example$)[\w.-]+)?$/;
// Shell commands that write to a file. `2>&1` is not a write, so a redirect counts only when its target is a file.
const WRITING_COMMAND = /\b(tee|mv|cp|rm|truncate|dd)\b|\bsed\b.*\s-i|\bperl\b.*\s-\w*i/;
// The target of a redirect: `> f`, `>> f`, `2> f`, `&> f`. The target of `2>&1` is `1`, which is not a file.
const REDIRECT_TARGET = /\d*>>?\s*&?["']?([^\s;&|'"`()]+)/g;
const BLOCKED_MESSAGE =
  "Blocked: .env holds this machine's own settings, so it is not edited by the agent. If it needs a change, ask the user to make it.";

const input = JSON.parse(readFileSync(0, 'utf8'));
if (isEnvEdit(input)) {
  console.error(BLOCKED_MESSAGE);
  process.exit(2);
}
process.exit(0);

function isEnvEdit({ tool_name: tool, tool_input: args = {} }) {
  if (FILE_TOOLS.has(tool)) return isEnvFile(args.file_path ?? args.notebook_path);
  if (tool === 'Bash') return writesEnvFile(args.command ?? '');
  return false;
}

function writesEnvFile(command) {
  const redirectTargets = [...command.matchAll(REDIRECT_TARGET)].map(([, target]) => target);
  if (redirectTargets.some(isEnvFile)) return true;
  return WRITING_COMMAND.test(command) && command.split(/[\s'"`;&|()<>=]+/).some(isEnvFile);
}

function isEnvFile(filePath = '') {
  return ENV_FILE.test(filePath);
}
