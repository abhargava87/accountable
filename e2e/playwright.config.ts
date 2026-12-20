import path from 'node:path';
import { defineConfig } from '@playwright/test';

const repo = path.resolve(__dirname, '..');
const backendPort = 8001;
const frontendPort = 5174;

// The tests run their own backend and frontend, on their own port and database file.
export default defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.ts',
  workers: 1,
  fullyParallel: false,
  // On CI the HTML report is also written, for the workflow to upload when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${frontendPort}`,
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --port ${backendPort}`,
      cwd: repo,
      url: `http://localhost:${backendPort}/api/health`,
      reuseExistingServer: false,
      env: { ACCOUNTABLE_DB_PATH: 'data/test.db' },
    },
    {
      // --bypass-lock: Vite refuses a second dev server for the project while `npm run dev` is running.
      // This one has its own port, backend and database, so the lock isn't needed.
      command: `npm run dev --workspace frontend -- --port ${frontendPort} --strictPort --bypass-lock`,
      cwd: repo,
      url: `http://localhost:${frontendPort}`,
      reuseExistingServer: false,
      env: { ACCOUNTABLE_API_TARGET: `http://127.0.0.1:${backendPort}` },
    },
  ],
});
