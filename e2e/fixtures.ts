// The test fixtures every spec uses. Two rules apply to every test (plan section 4):
// 1. The database is reset to the sample data before each test, using the same command as `npm run seed`.
// 2. Any console error or uncaught page error fails the test.
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, test as base } from '@playwright/test';
import { SUPABASE_URL, TEST_BACKEND_ENV } from './account';

const repo = path.resolve(__dirname, '..');
const run = promisify(execFile);

// Loads the sample data into data/test.db, with the same settings as the backend Playwright starts.
export async function resetSampleData(): Promise<void> {
  await run('uv', ['run', 'python', '-m', 'backend.seed'], {
    cwd: repo,
    env: { ...process.env, ...TEST_BACKEND_ENV },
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
    // Sign-in refusals from the fake server (a wrong password) are expected. Chrome logs each as a failed resource.
    let refusals = 0;
    page.on('response', (response) => {
      if (response.url().startsWith(SUPABASE_URL) && response.status() >= 400) refusals += 1;
    });
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console: ${message.text()} at ${message.location().url}`);
    });
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    await provide(page);
    const unexplained =
      refusals > 0 ? problems.filter((problem) => !problem.includes('Failed to load resource')) : problems;
    expect(unexplained, 'console errors on the page').toEqual([]);
  },
});

export { expect };
