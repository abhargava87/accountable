import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION } from '../../test/fixtures';
import {
  currentAccessToken,
  endSession,
  isSignedIn,
  setSession,
  signIn,
  signOut,
  STORAGE_KEY,
  subscribeSession,
  supabaseConfig,
  useSession,
  type Session,
} from './session';

function tokens(access = 'access-1', refresh = 'refresh-1', expiresIn = 3600): Response {
  return new Response(JSON.stringify({ access_token: access, refresh_token: refresh, expires_in: expiresIn }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function refusal(status: number): Response {
  return new Response(JSON.stringify({ error: 'invalid_grant' }), { status });
}

// The sign-in makes one request per call; each call gets the next reply in turn.
function stubFetch(...replies: (Response | Error)[]) {
  const fetch = vi.fn(async () => {
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next!;
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

// Reloads the session module, as opening the page again does, so it reads what is stored.
async function reloadSession() {
  vi.resetModules();
  return import('./session');
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('signing in', () => {
  it('sends the email and password to the Supabase token endpoint, and keeps the session', async () => {
    setSession(null);
    const fetch = stubFetch(tokens());
    await signIn('jane@team.example', 'secret');
    expect(fetch).toHaveBeenCalledWith(
      'https://team.example.test/auth/v1/token?grant_type=password',
      expect.objectContaining({
        method: 'POST',
        headers: { apikey: 'sb_publishable_test', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'jane@team.example', password: 'secret' }),
      }),
    );
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ accessToken: 'access-1' });
    expect(await currentAccessToken()).toBe('access-1');
  });

  it('says the email or password is wrong when Supabase refuses them', async () => {
    setSession(null);
    stubFetch(refusal(400));
    await expect(signIn('jane@team.example', 'nope')).rejects.toMatchObject({
      failure: 'wrong',
      message: "The email or password isn't right.",
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('treats a 401 from Supabase as a wrong email or password too', async () => {
    stubFetch(refusal(401));
    await expect(signIn('jane@team.example', 'nope')).rejects.toMatchObject({ failure: 'wrong' });
  });

  it('says Supabase is unreachable when it answers with a server error', async () => {
    stubFetch(refusal(500));
    await expect(signIn('jane@team.example', 'secret')).rejects.toMatchObject({
      failure: 'unreachable',
      message: "Accountable can't reach sign-in. Check the internet connection, then try again.",
    });
  });

  it('says Supabase is unreachable when the request never gets an answer', async () => {
    stubFetch(new TypeError('Failed to fetch'));
    await expect(signIn('jane@team.example', 'secret')).rejects.toMatchObject({ failure: 'unreachable' });
  });
});

describe('the stored session', () => {
  it('keeps the person signed in across a reload', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SESSION));
    const session = await reloadSession();
    expect(await session.currentAccessToken()).toBe(SESSION.accessToken);
  });

  it('starts signed out when what is stored cannot be read', async () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    const session = await reloadSession();
    expect(await session.currentAccessToken()).toBeNull();
  });

  it('starts signed out when what is stored is missing a field', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ accessToken: 'only-this' }));
    const session = await reloadSession();
    expect(await session.currentAccessToken()).toBeNull();
  });

  it('starts signed out when the browser blocks storage', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const session = await reloadSession();
    expect(await session.currentAccessToken()).toBeNull();
  });

  it('still signs in when the browser refuses to save the session', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    stubFetch(tokens());
    await signIn('jane@team.example', 'secret');
    expect(await currentAccessToken()).toBe('access-1');
  });

  it('removes the stored session when it is cleared', () => {
    setSession(SESSION);
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    setSession(null);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('signs out when the session is ended', async () => {
    setSession(SESSION);
    endSession();
    expect(await currentAccessToken()).toBeNull();
  });
});

describe('the token refresh', () => {
  const NOW = new Date('2026-12-16T10:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  function sessionEndingIn(milliseconds: number): Session {
    return { accessToken: 'old-access', refreshToken: 'refresh-0', expiresAt: NOW.getTime() + milliseconds };
  }

  it('gives the access token without asking Supabase while it has more than a minute left', async () => {
    setSession(sessionEndingIn(120_000));
    const fetch = stubFetch();
    expect(await currentAccessToken()).toBe('old-access');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refreshes a token that is within a minute of running out', async () => {
    setSession(sessionEndingIn(30_000));
    const fetch = stubFetch(tokens('new-access', 'refresh-2'));
    expect(await currentAccessToken()).toBe('new-access');
    expect(fetch).toHaveBeenCalledWith(
      'https://team.example.test/auth/v1/token?grant_type=refresh_token',
      expect.objectContaining({ body: JSON.stringify({ refresh_token: 'refresh-0' }) }),
    );
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({
      accessToken: 'new-access',
      refreshToken: 'refresh-2',
    });
  });

  it('shares one refresh between requests that arrive together', async () => {
    setSession(sessionEndingIn(0));
    let release!: (response: Response) => void;
    const fetch = vi.fn(() => new Promise<Response>((resolve) => (release = resolve)));
    vi.stubGlobal('fetch', fetch);
    const first = currentAccessToken();
    const second = currentAccessToken();
    release(tokens('new-access'));
    expect(await first).toBe('new-access');
    expect(await second).toBe('new-access');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('ends the session when Supabase refuses the refresh token', async () => {
    setSession(sessionEndingIn(0));
    stubFetch(refusal(400));
    await currentAccessToken();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(await currentAccessToken()).toBeNull();
  });

  it('keeps the session and the current token when Supabase cannot be reached to refresh', async () => {
    setSession(sessionEndingIn(0));
    stubFetch(new TypeError('offline'));
    expect(await currentAccessToken()).toBe('old-access');
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('keeps the session when Supabase answers the refresh with a server error', async () => {
    setSession(sessionEndingIn(0));
    stubFetch(refusal(503));
    expect(await currentAccessToken()).toBe('old-access');
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });
});

describe('reading the Supabase settings', () => {
  it('gives the address without a trailing slash', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://team.example.test/');
    expect(supabaseConfig()).toEqual({ url: 'https://team.example.test', key: 'sb_publishable_test' });
  });

  it('gives the publishable key from the settings', () => {
    expect(supabaseConfig().key).toBe('sb_publishable_test');
  });
});

describe('useSession', () => {
  it('tells the screens when the session changes', () => {
    const { result } = renderHook(() => useSession());
    expect(result.current).toEqual(SESSION);
    act(() => setSession(null));
    expect(result.current).toBeNull();
  });
});

describe('signing out', () => {
  it('ends the sign-in in this browser at once, and removes the stored session', async () => {
    stubFetch(new Response(null, { status: 204 }));
    await signOut();
    expect(isSignedIn()).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("asks Supabase to end only this sign-in, with the sign-in's own token", async () => {
    const fetch = stubFetch(new Response(null, { status: 204 }));
    await signOut();
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://team.example.test/auth/v1/logout?scope=local');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ apikey: 'sb_publishable_test', Authorization: `Bearer ${SESSION.accessToken}` });
  });

  it('still signs out when Supabase cannot be reached', async () => {
    stubFetch(new Error('offline'));
    await expect(signOut()).resolves.toBeUndefined();
    expect(isSignedIn()).toBe(false);
  });

  it('asks Supabase nothing when nobody is signed in', async () => {
    setSession(null);
    const fetch = stubFetch();
    await signOut();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('subscribeSession', () => {
  it('tells a listener each change, refreshed tokens included, until it unsubscribes', () => {
    let calls = 0;
    const unsubscribe = subscribeSession(() => calls++);
    setSession({ ...SESSION, accessToken: 'refreshed' });
    setSession(null);
    unsubscribe();
    setSession(SESSION);
    expect(calls).toBe(2);
  });
});
