// Colours live in tokens.css only. A literal colour anywhere else would not change in dark mode.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '..');
const LITERAL_COLOR = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\w-])|\brgba?\(|\bhsla?\(/;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx|css)$/.test(entry.name) ? [full] : [];
  });
}

// Test files, the test helpers and tokens.css are where colours may be written.
function isChecked(file: string): boolean {
  const relative = path.relative(SRC, file);
  return !/\.test\.|^test[\\/]|^theme[\\/]tokens\.css$/.test(relative);
}

describe('colours', () => {
  it('appear only as tokens in tokens.css, never as literals elsewhere in frontend/src', () => {
    const offenders = sourceFiles(SRC)
      .filter(isChecked)
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .filter((line) => LITERAL_COLOR.test(line))
          .map((line) => `${path.relative(SRC, file)}: ${line.trim()}`),
      );
    expect(offenders).toEqual([]);
  });
});
