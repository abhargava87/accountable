import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { isSignedIn, subscribeSession } from '../features/sign-in/session';
import { ApiError, BackendUnreachableError } from './client';
import { setBackendDown } from './backendStatus';

function noRetry(error: unknown): boolean {
  return error instanceof ApiError || error instanceof BackendUnreachableError;
}

function track(error: unknown): void {
  if (error instanceof BackendUnreachableError) setBackendDown(true);
}

export function createQueryClient(): QueryClient {
  const client = new QueryClient({
    queryCache: new QueryCache({
      onError: track,
      onSuccess: () => setBackendDown(false),
    }),
    mutationCache: new MutationCache({
      onError: track,
      onSuccess: () => setBackendDown(false),
    }),
    defaultOptions: {
      queries: {
        retry: (failures, error) => !noRetry(error) && failures < 1,
        refetchOnWindowFocus: true,
      },
      mutations: {
        retry: false,
      },
    },
  });
  // Signing in or out clears what was loaded, so the next person never sees the last person's records (spec 2.9).
  // A refreshed token is the same person, so the loaded data is kept then.
  let signedIn = isSignedIn();
  subscribeSession(() => {
    if (isSignedIn() === signedIn) return;
    signedIn = isSignedIn();
    client.clear();
  });
  return client;
}
