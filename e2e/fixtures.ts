// The test fixtures every spec uses. Two rules apply to every test (plan section 4):
// 1. The database is reset to the sample data before each test, using the same command as `npm run seed`.
// 2. Any console error or uncaught page error fails the test.
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, test as base } from '@playwright/test';

const repo = path.resolve(__dirname, '..');
const run = promisify(execFile);

// Loads the sample data into data/test.db. The backend started by Playwright reads the same file.
export async function resetSampleData(): Promise<void> {
  await run('uv', ['run', 'python', '-m', 'backend.seed'], {
    cwd: repo,
    env: { ...process.env, ACCOUNTABLE_DB_PATH: 'data/test.db' },
  });
}

export const test = base.extend<{ resetData: void }>({
  resetData: [
    // Playwright requires an object pattern as the first argument, even an empty one, when a fixture has no dependencies.
    // eslint-disable-next-line no-empty-pattern
    async ({}, provide) => {
      await resetSampleData();
      await provide();
    },
    { auto: true },
  ],
  page: async ({ page }, provide) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console: ${message.text()} at ${message.location().url}`);
    });
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    await provide(page);
    expect(problems, 'console errors on the page').toEqual([]);
  },
});

export { expect };
