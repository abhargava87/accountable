import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { keys } from '../api/queries';
import { ME } from './fixtures';

// Renders a component with a query cache already holding the given data, so no request is made.
// Entries are seeded as [queryKey, data] pairs. The team's time is seeded too, unless a test gives its own (spec 2.6).
export function renderWithData(ui: ReactElement, seed: [QueryKey, unknown][] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, data] of [[keys.me, ME] as [QueryKey, unknown], ...seed]) client.setQueryData(key, data);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}
