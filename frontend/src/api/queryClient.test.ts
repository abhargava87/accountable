import { afterEach, describe, expect, it, vi } from 'vitest';
import { SESSION } from '../test/fixtures';
import { setSession } from '../features/sign-in/session';
import { isBackendDown, setBackendDown } from './backendStatus';
import { ApiError, BackendUnreachableError } from './client';
import { createQueryClient } from './queryClient';

afterEach(() => {
  setBackendDown(false);
  vi.unstubAllGlobals();
});

describe('query retries', () => {
  it('does not retry a request the backend refused, since the same answer would come back', async () => {
    const client = createQueryClient();
    const request = vi.fn(async () => {
      throw new ApiError(422, 'Enter a name.');
    });

    await expect(client.fetchQuery({ queryKey: ['refused'], queryFn: request })).rejects.toThrow('Enter a name.');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('does not retry when the backend is not running', async () => {
    const client = createQueryClient();
    const request = vi.fn(async () => {
      throw new BackendUnreachableError();
    });

    await expect(client.fetchQuery({ queryKey: ['unreachable'], queryFn: request })).rejects.toThrow(
      "Accountable isn't running.",
    );
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('retries any other failure once', async () => {
    const client = createQueryClient();
    const request = vi.fn(async () => {
      throw new Error('A hiccup');
    });

    await expect(client.fetchQuery({ queryKey: ['hiccup'], queryFn: request, retryDelay: 0 })).rejects.toThrow(
      'A hiccup',
    );
    expect(request).toHaveBeenCalledTimes(2);
  });
});

describe('backend status from requests', () => {
  it('marks the backend down when a query finds nothing answering, and up again on the next answer', async () => {
    const client = createQueryClient();
    await expect(
      client.fetchQuery({ queryKey: ['down'], queryFn: async () => Promise.reject(new BackendUnreachableError()) }),
    ).rejects.toThrow();
    expect(isBackendDown()).toBe(true);

    await client.fetchQuery({ queryKey: ['up'], queryFn: async () => 'ok' });
    expect(isBackendDown()).toBe(false);
  });

  it('marks the backend down when a save finds nothing answering', async () => {
    const client = createQueryClient();
    const mutation = client.getMutationCache().build(client, {
      mutationFn: async () => {
        throw new BackendUnreachableError();
      },
    });

    await expect(mutation.execute(undefined)).rejects.toThrow();
    expect(isBackendDown()).toBe(true);
  });

  it('marks the backend up again after a save goes through', async () => {
    setBackendDown(true);
    const client = createQueryClient();
    const mutation = client.getMutationCache().build(client, { mutationFn: async () => 'saved' });

    await expect(mutation.execute(undefined)).resolves.toBe('saved');
    expect(isBackendDown()).toBe(false);
  });

  it('does not retry a failed save on its own', async () => {
    const client = createQueryClient();
    const save = vi.fn(async () => {
      throw new Error('The database is locked.');
    });
    const mutation = client.getMutationCache().build(client, { mutationFn: save });

    await expect(mutation.execute(undefined)).rejects.toThrow('The database is locked.');
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('the cache and the sign-in', () => {
  it('clears what was loaded when the person signs out', () => {
    const client = createQueryClient();
    client.setQueryData(['organizations'], [{ id: 1 }]);
    setSession(null);
    expect(client.getQueryData(['organizations'])).toBeUndefined();
  });

  it('clears what was loaded when someone signs in', () => {
    setSession(null);
    const client = createQueryClient();
    client.setQueryData(['organizations'], [{ id: 1 }]);
    setSession(SESSION);
    expect(client.getQueryData(['organizations'])).toBeUndefined();
  });

  it('keeps what was loaded when the token is refreshed, since it is still the same person', () => {
    const client = createQueryClient();
    client.setQueryData(['organizations'], [{ id: 1 }]);
    setSession({ ...SESSION, accessToken: 'refreshed' });
    expect(client.getQueryData(['organizations'])).toEqual([{ id: 1 }]);
  });
});
