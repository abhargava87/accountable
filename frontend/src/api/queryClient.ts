import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError, BackendUnreachableError } from './client';
import { setBackendDown } from './backendStatus';

function noRetry(error: unknown): boolean {
  return error instanceof ApiError || error instanceof BackendUnreachableError;
}

function track(error: unknown): void {
  if (error instanceof BackendUnreachableError) setBackendDown(true);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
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
}
