// The test account, the fake sign-in server it signs in to (e2e/fake-supabase.py) and the team zone the tests pin.
// Every spec and the Playwright config read these, so they agree. Nothing here reaches the internet (spec 2.8).
import fs from 'node:fs';
import path from 'node:path';

export const SUPABASE_PORT = 8790;
export const SUPABASE_URL = `http://127.0.0.1:${SUPABASE_PORT}`;
export const PUBLISHABLE_KEY = 'sb_publishable_e2e';
export const FRONTEND_ORIGIN = 'http://localhost:5174';

// The zone the backend runs in during the tests. It isn't the computer's zone, so a test that uses the wrong clock fails.
export const TEAM_ZONE = 'Pacific/Auckland';

// The account the fake sign-in server accepts. The name comes from its user_metadata.full_name.
export const ACCOUNT = { email: 'sam@team.example', password: 'test-only-password', name: 'Sam Rivera' };

// The browser's saved session, written by the global setup. Every spec starts signed in from it.
export const STORAGE_KEY = 'accountable-session';
export const STORAGE_STATE = path.join(__dirname, '.auth', 'user.json');

interface SavedSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

// The signed-in session as the browser holds it, read from the saved storage state.
export function savedSession(): SavedSession {
  const state = JSON.parse(fs.readFileSync(STORAGE_STATE, 'utf8')) as {
    origins: { localStorage: { name: string; value: string }[] }[];
  };
  const entry = state.origins.flatMap((origin) => origin.localStorage).find((item) => item.name === STORAGE_KEY);
  if (!entry) throw new Error('The saved storage state holds no sign-in. Run the end-to-end tests again.');
  return JSON.parse(entry.value) as SavedSession;
}

// The header that carries the signed-in person's token, for requests made outside the page (spec 3.4).
export function authorization(): Record<string, string> {
  return { Authorization: `Bearer ${savedSession().accessToken}` };
}

// The environment the backend runs in during the tests: the test database, the fake sign-in server and the pinned zone.
export const TEST_BACKEND_ENV = {
  DATABASE_URL: 'sqlite:///data/test.db',
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
  ACCOUNTABLE_TIME_ZONE: TEAM_ZONE,
};
