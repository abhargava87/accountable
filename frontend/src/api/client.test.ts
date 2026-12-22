import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentAccessToken, setSession, STORAGE_KEY } from '../features/sign-in/session';
import { SESSION } from '../test/fixtures';
import { api, ApiError, BackendUnreachableError } from './client';

function reply(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Every request gets this reply, and the mock keeps what was sent.
function stubFetch(response: () => Response | Promise<Response>) {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => response());
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the sign-in token', () => {
  it('sends the signed-in person’s token with each request', async () => {
    setSession(SESSION);
    const fetch = stubFetch(() => reply(200, []));
    await api.get('/stages');
    expect(fetch).toHaveBeenCalledWith('/api/stages', {
      method: 'GET',
      headers: { Authorization: 'Bearer test-access-token' },
      body: undefined,
    });
  });

  it('sends no token when nobody is signed in', async () => {
    setSession(null);
    const fetch = stubFetch(() => reply(200, []));
    await api.get('/stages');
    expect(fetch.mock.calls[0][1]?.headers).toEqual({});
  });

  it('ends the session when the backend refuses the token', async () => {
    setSession(SESSION);
    stubFetch(() => reply(401, { detail: 'Sign in to use Accountable.' }));
    await expect(api.get('/stages')).rejects.toMatchObject({ status: 401, message: 'Sign in to use Accountable.' });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(await currentAccessToken()).toBeNull();
  });
});

describe('requests and replies', () => {
  it('sends a save as JSON, with its content type', async () => {
    setSession(SESSION);
    const fetch = stubFetch(() => reply(200, { id: 1 }));
    const saved = await api.post<{ id: number }>('/organizations', { name: 'Acme' });
    expect(saved).toEqual({ id: 1 });
    expect(fetch.mock.calls[0][1]).toEqual({
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-access-token' },
      body: JSON.stringify({ name: 'Acme' }),
    });
  });

  it('gives nothing back for a delete that answers with no content', async () => {
    setSession(SESSION);
    stubFetch(() => reply(204));
    await expect(api.delete('/organizations/1')).resolves.toBeUndefined();
  });

  it('gives the rule’s message when a save is refused', async () => {
    setSession(SESSION);
    stubFetch(() => reply(400, { detail: 'A deal needs a stage.' }));
    await expect(api.post('/deals', {})).rejects.toMatchObject({
      status: 400,
      message: 'A deal needs a stage.',
      fieldErrors: {},
    });
  });

  it('gives each invalid field its first message', async () => {
    setSession(SESSION);
    stubFetch(() =>
      reply(422, {
        detail: [
          { loc: ['body', 'name'], msg: 'Enter a name.' },
          { loc: ['body', 'name'], msg: 'Enter a shorter name.' },
          { loc: ['body', 'email'], msg: 'Enter a valid email address.' },
        ],
      }),
    );
    const error = await api.post('/contacts', {}).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('Enter a name.');
    expect((error as ApiError).fieldErrors).toEqual({
      name: 'Enter a name.',
      email: 'Enter a valid email address.',
    });
  });

  it('asks the person to check the fields when a list of errors is empty', async () => {
    setSession(SESSION);
    stubFetch(() => reply(422, { detail: [] }));
    await expect(api.post('/contacts', {})).rejects.toMatchObject({ message: 'Check the highlighted fields.' });
  });

  it('uses a plain message when a refused reply has no detail the browser can read', async () => {
    setSession(SESSION);
    stubFetch(() => reply(400, { detail: ['not', 'a', 'list', 'of', 'errors'] }));
    await expect(api.post('/contacts', {})).rejects.toMatchObject({
      message: 'Something went wrong. Try again.',
    });
  });

  it('uses a plain message when a refused reply is not JSON', async () => {
    setSession(SESSION);
    stubFetch(() => new Response('oops', { status: 400 }));
    await expect(api.post('/contacts', {})).rejects.toMatchObject({
      message: 'Something went wrong. Try again.',
    });
  });

  it('treats a server error with no detail as the backend not running', async () => {
    setSession(SESSION);
    stubFetch(() => reply(500, {}));
    await expect(api.get('/stages')).rejects.toBeInstanceOf(BackendUnreachableError);
  });

  it('treats a request that gets no answer as the backend not running', async () => {
    setSession(SESSION);
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(api.get('/stages')).rejects.toBeInstanceOf(BackendUnreachableError);
  });
});
