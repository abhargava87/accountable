// The person's sign-in with Supabase Auth (spec 2.9). The browser holds only the publishable key and the person's
// own session tokens. The session is kept in this browser, so a reload keeps the person signed in.
import { useSyncExternalStore } from 'react';

export interface Session {
  accessToken: string;
  refreshToken: string;
  // When the access token stops working, in milliseconds since 1970.
  expiresAt: number;
}

export type SignInFailure = 'wrong' | 'unreachable';

export class SignInError extends Error {
  readonly failure: SignInFailure;

  constructor(failure: SignInFailure) {
    super(
      failure === 'wrong'
        ? "The email or password isn't right."
        : "Accountable can't reach sign-in. Check the internet connection, then try again.",
    );
    this.name = 'SignInError';
    this.failure = failure;
  }
}

export const STORAGE_KEY = 'accountable-session';
// Refresh the access token this long before it runs out, so a request doesn't go out with a token that has expired.
const REFRESH_MARGIN_MS = 60_000;

// The Supabase project's address and publishable key, from the repo's .env (spec 2.6). Vite gives them to the app.
export function supabaseConfig(): { url: string; key: string } {
  return {
    url: (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, ''),
    key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
  };
}

function readStored(): Session | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (typeof parsed.accessToken !== 'string' || typeof parsed.refreshToken !== 'string') return null;
    if (typeof parsed.expiresAt !== 'number') return null;
    return { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken, expiresAt: parsed.expiresAt };
  } catch {
    // Storage is blocked, or holds something unreadable. The person signs in again.
    return null;
  }
}

function writeStored(session: Session | null): void {
  try {
    if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage is blocked in some browser settings. The session still lasts until the page is closed.
  }
}

let current: Session | null = readStored();
const listeners = new Set<() => void>();

// Sets the session (or clears it) and tells the screens. The sign-in gate reads this to choose what to show.
export function setSession(session: Session | null): void {
  current = session;
  writeStored(session);
  listeners.forEach((listener) => listener());
}

// Tells a listener each time the session changes, including when a refreshed token replaces the old one.
export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isSignedIn(): boolean {
  return current !== null;
}

export function useSession(): Session | null {
  return useSyncExternalStore(
    subscribeSession,
    () => current,
    () => null,
  );
}

// Ends the session in this browser, for example when the backend refuses the token. The gate then shows sign-in.
export function endSession(): void {
  setSession(null);
}

async function requestToken(
  grant: 'password' | 'refresh_token',
  body: Record<string, string>,
  fetchImpl: typeof fetch,
): Promise<Session> {
  const { url, key } = supabaseConfig();
  let response: Response;
  try {
    response = await fetchImpl(`${url}/auth/v1/token?grant_type=${grant}`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new SignInError('unreachable');
  }
  if (response.status === 400 || response.status === 401) throw new SignInError('wrong');
  if (!response.ok) throw new SignInError('unreachable');
  const data = (await response.json()) as { access_token: string; refresh_token: string; expires_in: number };
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
}

// Signs in with an email and password. Throws SignInError when the password is wrong or Supabase can't be reached.
export async function signIn(email: string, password: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  setSession(await requestToken('password', { email, password }, fetchImpl));
}

// Signs out of this browser. The sign-in ends here at once, so the sign-in screen shows whatever the network does.
// Supabase is then told to end this sign-in only (scope=local), so the person's other devices stay signed in. If that
// call fails, the token expires on its own, so the failure is not shown (spec 2.9).
export async function signOut(fetchImpl: typeof fetch = fetch): Promise<void> {
  const session = current;
  endSession();
  if (!session) return;
  const { url, key } = supabaseConfig();
  try {
    await fetchImpl(`${url}/auth/v1/logout?scope=local`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${session.accessToken}` },
    });
  } catch {
    // Supabase can't be reached. This browser is already signed out.
  }
}

let refreshing: Promise<Session | null> | null = null;

// The access token to send with a request, refreshed first when it is close to expiring. Null when nobody is signed in.
// If Supabase can't be reached, the current token is used; the backend then answers 401 if it has really expired.
export async function currentAccessToken(fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const session = current;
  if (!session) return null;
  if (session.expiresAt - Date.now() > REFRESH_MARGIN_MS) return session.accessToken;
  // Requests that arrive together share one refresh.
  let pending = refreshing;
  if (!pending) {
    pending = refresh(session, fetchImpl).finally(() => {
      refreshing = null;
    });
    refreshing = pending;
  }
  const next = await pending;
  return next ? next.accessToken : session.accessToken;
}

async function refresh(session: Session, fetchImpl: typeof fetch): Promise<Session | null> {
  try {
    const next = await requestToken('refresh_token', { refresh_token: session.refreshToken }, fetchImpl);
    setSession(next);
    return next;
  } catch (error) {
    // Supabase refused the refresh token: the sign-in has ended. A network failure keeps the session for now.
    if (error instanceof SignInError && error.failure === 'wrong') endSession();
    return null;
  }
}
