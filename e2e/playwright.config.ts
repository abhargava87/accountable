import path from 'node:path';
import { defineConfig } from '@playwright/test';
import { PUBLISHABLE_KEY, STORAGE_STATE, SUPABASE_PORT, SUPABASE_URL, TEST_BACKEND_ENV } from './account';

const repo = path.resolve(__dirname, '..');
const backendPort = 8001;
const frontendPort = 5174;

// The tests run their own fake sign-in server, backend and frontend, on their own ports, database and team zone (spec 2.8).
export default defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.ts',
  workers: 1,
  fullyParallel: false,
  globalSetup: path.join(__dirname, 'global-setup.ts'),
  // Every spec starts signed in, except the sign-in spec, which starts signed out.
  use: {
    baseURL: `http://localhost:${frontendPort}`,
    channel: 'chrome',
    trace: 'retain-on-failure',
    storageState: STORAGE_STATE,
  },
  // On CI the HTML report is also written, for the workflow to upload when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  webServer: [
    {
      command: `uv run python e2e/fake-supabase.py ${SUPABASE_PORT}`,
      cwd: repo,
      url: `${SUPABASE_URL}/health`,
      reuseExistingServer: false,
    },
    {
      // The test database is rebuilt on every run, so an old file from an earlier schema can't break the tests. It is
      // git-ignored and holds only test data. node runs the removal, so it works on Windows too.
      command: `node -e "require('fs').rmSync('data/test.db', { force: true })" && uv run uvicorn backend.main:app --port ${backendPort}`,
      cwd: repo,
      url: `http://localhost:${backendPort}/api/health`,
      reuseExistingServer: false,
      env: TEST_BACKEND_ENV,
    },
    {
      // --bypass-lock: Vite refuses a second dev server for the project while `npm run dev` is running.
      // This one has its own port, backend and sign-in server, so the lock isn't needed.
      command: `npm run dev --workspace frontend -- --port ${frontendPort} --strictPort --bypass-lock`,
      cwd: repo,
      url: `http://localhost:${frontendPort}`,
      reuseExistingServer: false,
      env: {
        ACCOUNTABLE_API_TARGET: `http://127.0.0.1:${backendPort}`,
        VITE_SUPABASE_URL: SUPABASE_URL,
        VITE_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      },
    },
  ],
});
