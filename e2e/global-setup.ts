// Signs the test account in once, through the fake sign-in server, and saves the session as the browser's storage state.
// Each spec then starts signed in, with no sign-in screen in the way. The sign-in spec starts signed out (spec 2.8).
import fs from 'node:fs';
import path from 'node:path';
import { ACCOUNT, FRONTEND_ORIGIN, PUBLISHABLE_KEY, STORAGE_KEY, STORAGE_STATE, SUPABASE_URL } from './account';

export default async function globalSetup(): Promise<void> {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: PUBLISHABLE_KEY },
    body: JSON.stringify({ email: ACCOUNT.email, password: ACCOUNT.password }),
  });
  if (!response.ok) {
    throw new Error(`The test sign-in failed with ${response.status}. Is the fake sign-in server running?`);
  }
  const tokens = (await response.json()) as { access_token: string; refresh_token: string; expires_in: number };
  const session = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + tokens.expires_in * 1000,
  };
  fs.mkdirSync(path.dirname(STORAGE_STATE), { recursive: true });
  fs.writeFileSync(
    STORAGE_STATE,
    JSON.stringify(
      {
        cookies: [],
        origins: [
          {
            origin: FRONTEND_ORIGIN,
            localStorage: [{ name: STORAGE_KEY, value: JSON.stringify(session) }],
          },
        ],
      },
      null,
      2,
    ),
  );
}
