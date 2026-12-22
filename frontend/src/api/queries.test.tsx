import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACME, DASHBOARD, MAYA, ME, ORDER, STAGES } from '../test/fixtures';
import { ApiError } from './client';
import {
  keys,
  refreshAll,
  useContact,
  useContacts,
  useCreateActivity,
  useCreateContact,
  useCreateDeal,
  useCreateOrganization,
  useDashboard,
  useDeal,
  useDeals,
  useDeleteActivity,
  useDeleteContact,
  useDeleteDeal,
  useDeleteOrganization,
  useMe,
  useMoveDeal,
  useSearch,
  useTeamTime,
  useOrganization,
  useOrganizations,
  useStages,
  useUpdateActivity,
  useUpdateContact,
  useUpdateDeal,
  useUpdateOrganization,
} from './queries';

interface Request {
  method: string | undefined;
  url: string | undefined;
  body: unknown;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function noContent(): Response {
  return new Response(null, { status: 204 });
}

function makeClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

// Stubs fetch. Every request gets the answer from `answer`, which defaults to an empty JSON object.
function stubApi(answer: () => Response = () => json({})) {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => answer());
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function requestsTo(fetch: ReturnType<typeof stubApi>, url: string, method = 'GET'): number {
  return fetch.mock.calls.filter(([called, init]) => called === url && (init?.method ?? 'GET') === method).length;
}

function lastRequest(fetch: ReturnType<typeof stubApi>): Request {
  const [url, init] = fetch.mock.lastCall ?? [];
  return { method: init?.method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('reading records', () => {
  it('loads the stages, which then stay put until the page is reloaded', async () => {
    const fetch = stubApi(() => json(STAGES));
    const client = makeClient();
    const first = renderHook(() => useStages(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(first.result.current.data).toEqual(STAGES));
    expect(fetch).toHaveBeenCalledWith('/api/stages', expect.objectContaining({ method: 'GET' }));
    first.unmount();

    const second = renderHook(() => useStages(), { wrapper: wrapperFor(client) });
    expect(second.result.current.data).toEqual(STAGES);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    { name: 'the dashboard', useHook: () => useDashboard(), path: '/api/dashboard', payload: DASHBOARD },
    { name: 'the organizations', useHook: () => useOrganizations(), path: '/api/organizations', payload: [ACME] },
    { name: 'the contacts', useHook: () => useContacts(), path: '/api/contacts', payload: [MAYA] },
    { name: 'the deals', useHook: () => useDeals(), path: '/api/deals', payload: [ORDER] },
  ])('loads $name from $path', async ({ useHook, path, payload }) => {
    const fetch = stubApi(() => json(payload));
    const { result } = renderHook(() => useHook(), { wrapper: wrapperFor(makeClient()) });
    await waitFor(() => expect(result.current.data).toEqual(payload));
    expect(fetch).toHaveBeenCalledWith(path, expect.objectContaining({ method: 'GET' }));
  });

  it.each([
    {
      name: 'an organization',
      useHook: () => useOrganization(1),
      path: '/api/organizations/1',
      payload: { ...ACME, contacts: [MAYA], deals: [ORDER] },
    },
    {
      name: 'a contact',
      useHook: () => useContact(1),
      path: '/api/contacts/1',
      payload: { ...MAYA, deals: [ORDER], timeline: [] },
    },
    { name: 'a deal', useHook: () => useDeal(7), path: '/api/deals/7', payload: { ...ORDER, timeline: [] } },
  ])('loads one record, $name, from its own path', async ({ useHook, path, payload }) => {
    const fetch = stubApi(() => json(payload));
    const { result } = renderHook(() => useHook(), { wrapper: wrapperFor(makeClient()) });
    await waitFor(() => expect(result.current.data).toEqual(payload));
    expect(fetch).toHaveBeenCalledWith(path, expect.objectContaining({ method: 'GET' }));
  });

  it('keeps each loaded record under its key, so every page that asks for it gets the same copy', async () => {
    stubApi(() => json({ ...ORDER, timeline: [] }));
    const client = makeClient();
    const { result } = renderHook(() => useDeal(7), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData(keys.deal(7))).toEqual({ ...ORDER, timeline: [] });
  });

  it('shows the message the server gives when a record cannot be loaded', async () => {
    stubApi(() => json({ detail: 'Deal not found.' }, 404));
    const { result } = renderHook(() => useDeal(99), { wrapper: wrapperFor(makeClient()) });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(result.current.error?.message).toBe('Deal not found.');
  });
});

describe('saving records', () => {
  it('creates an organization with a POST to the organizations list', async () => {
    const fetch = stubApi(() => json(ACME, 201));
    const { result } = renderHook(() => useCreateOrganization(), { wrapper: wrapperFor(makeClient()) });
    await act(() => result.current.mutateAsync({ name: 'Acme Corp', industry: 'Software' }));
    expect(lastRequest(fetch)).toEqual({
      method: 'POST',
      url: '/api/organizations',
      body: { name: 'Acme Corp', industry: 'Software' },
    });
  });

  it('updates an organization with a PATCH to its own path', async () => {
    const fetch = stubApi(() => json(ACME));
    const { result } = renderHook(() => useUpdateOrganization(1), { wrapper: wrapperFor(makeClient()) });
    await act(() => result.current.mutateAsync({ website: 'https://acme.example' }));
    expect(lastRequest(fetch)).toEqual({
      method: 'PATCH',
      url: '/api/organizations/1',
      body: { website: 'https://acme.example' },
    });
  });

  it('deletes an organization with a DELETE to its own path', async () => {
    const fetch = stubApi(noContent);
    const { result } = renderHook(() => useDeleteOrganization(), { wrapper: wrapperFor(makeClient()) });
    await act(() => result.current.mutateAsync(4));
    expect(lastRequest(fetch)).toEqual({ method: 'DELETE', url: '/api/organizations/4', body: undefined });
  });

  it('creates a contact, updates one and deletes one', async () => {
    const fetch = stubApi(() => json(MAYA));
    const client = makeClient();

    const create = renderHook(() => useCreateContact(), { wrapper: wrapperFor(client) });
    await act(() => create.result.current.mutateAsync({ name: 'Maya Chen', status: 'lead', organization_id: 1 }));
    expect(lastRequest(fetch)).toEqual({
      method: 'POST',
      url: '/api/contacts',
      body: { name: 'Maya Chen', status: 'lead', organization_id: 1 },
    });

    const update = renderHook(() => useUpdateContact(1), { wrapper: wrapperFor(client) });
    await act(() => update.result.current.mutateAsync({ status: 'customer' }));
    expect(lastRequest(fetch)).toEqual({ method: 'PATCH', url: '/api/contacts/1', body: { status: 'customer' } });

    fetch.mockImplementation(async () => noContent());
    const remove = renderHook(() => useDeleteContact(), { wrapper: wrapperFor(client) });
    await act(() => remove.result.current.mutateAsync(1));
    expect(lastRequest(fetch)).toEqual({ method: 'DELETE', url: '/api/contacts/1', body: undefined });
  });

  it('creates a deal, updates one and deletes one', async () => {
    const fetch = stubApi(() => json({ ...ORDER, timeline: [] }));
    const client = makeClient();

    const create = renderHook(() => useCreateDeal(), { wrapper: wrapperFor(client) });
    await act(() =>
      create.result.current.mutateAsync({
        name: 'Renewal',
        organization_id: 1,
        main_contact_id: 1,
        value: 12500,
        stage: 'proposal',
      }),
    );
    expect(lastRequest(fetch)).toEqual({
      method: 'POST',
      url: '/api/deals',
      body: { name: 'Renewal', organization_id: 1, main_contact_id: 1, value: 12500, stage: 'proposal' },
    });

    const update = renderHook(() => useUpdateDeal(7), { wrapper: wrapperFor(client) });
    await act(() => update.result.current.mutateAsync({ value: 15000 }));
    expect(lastRequest(fetch)).toEqual({ method: 'PATCH', url: '/api/deals/7', body: { value: 15000 } });

    fetch.mockImplementation(async () => noContent());
    const remove = renderHook(() => useDeleteDeal(), { wrapper: wrapperFor(client) });
    await act(() => remove.result.current.mutateAsync(7));
    expect(lastRequest(fetch)).toEqual({ method: 'DELETE', url: '/api/deals/7', body: undefined });
  });

  it('sends a move as the stage and position only, to the deal move path', async () => {
    const fetch = stubApi(() => json({ ...ORDER, stage: 'negotiation', timeline: [] }));
    const { result } = renderHook(() => useMoveDeal(), { wrapper: wrapperFor(makeClient()) });
    await act(() => result.current.mutateAsync({ id: 7, stage: 'negotiation', position: 0 }));
    expect(lastRequest(fetch)).toEqual({
      method: 'POST',
      url: '/api/deals/7/move',
      body: { stage: 'negotiation', position: 0 },
    });
  });

  it('logs an activity with a POST, and updates or deletes one by its id', async () => {
    const fetch = stubApi(() => json({ id: 11 }));
    const client = makeClient();

    const create = renderHook(() => useCreateActivity(), { wrapper: wrapperFor(client) });
    await act(() =>
      create.result.current.mutateAsync({ kind: 'call', contact_id: 1, description: 'Called about the renewal' }),
    );
    expect(lastRequest(fetch)).toEqual({
      method: 'POST',
      url: '/api/activities',
      body: { kind: 'call', contact_id: 1, description: 'Called about the renewal' },
    });

    const update = renderHook(() => useUpdateActivity(11), { wrapper: wrapperFor(client) });
    await act(() => update.result.current.mutateAsync({ done: true }));
    expect(lastRequest(fetch)).toEqual({ method: 'PATCH', url: '/api/activities/11', body: { done: true } });

    fetch.mockImplementation(async () => noContent());
    const remove = renderHook(() => useDeleteActivity(), { wrapper: wrapperFor(client) });
    await act(() => remove.result.current.mutateAsync(11));
    expect(lastRequest(fetch)).toEqual({ method: 'DELETE', url: '/api/activities/11', body: undefined });
  });
});

describe('refreshing after a save', () => {
  it('reloads the lists and the dashboard, which any save can change', async () => {
    const fetch = stubApi(() => json([]));
    const { result } = renderHook(() => ({ deals: useDeals(), dashboard: useDashboard(), save: useCreateDeal() }), {
      wrapper: wrapperFor(makeClient()),
    });
    await waitFor(() => expect(result.current.deals.isSuccess).toBe(true));
    expect(requestsTo(fetch, '/api/deals')).toBe(1);

    await act(() =>
      result.current.save.mutateAsync({ name: 'Renewal', organization_id: null, main_contact_id: null, value: 1 }),
    );
    await waitFor(() => expect(requestsTo(fetch, '/api/deals')).toBe(2));
    expect(requestsTo(fetch, '/api/dashboard')).toBe(2);
  });

  it('leaves the stages alone, since a save cannot change them', async () => {
    const fetch = stubApi(() => json([]));
    const { result } = renderHook(() => ({ stages: useStages(), deals: useDeals(), save: useDeleteDeal() }), {
      wrapper: wrapperFor(makeClient()),
    });
    await waitFor(() => expect(result.current.deals.isSuccess).toBe(true));

    fetch.mockImplementation(async () => noContent());
    await act(() => result.current.save.mutateAsync(7));
    await waitFor(() => expect(requestsTo(fetch, '/api/deals')).toBe(2));
    expect(requestsTo(fetch, '/api/stages')).toBe(1);
  });

  it('reloads the figures even when the save is refused', async () => {
    const fetch = stubApi(() => json({ detail: 'That deal is closed.' }, 409));
    const { result } = renderHook(() => ({ dashboard: useDashboard(), save: useUpdateDeal(7) }), {
      wrapper: wrapperFor(makeClient()),
    });
    await waitFor(() => expect(requestsTo(fetch, '/api/dashboard')).toBe(1));

    await act(async () => {
      await expect(result.current.save.mutateAsync({ value: 1 })).rejects.toThrow('That deal is closed.');
    });
    await waitFor(() => expect(requestsTo(fetch, '/api/dashboard')).toBe(2));
  });

  it('refreshAll reloads organizations, contacts, deals, search and the dashboard, and not the stages', async () => {
    const fetch = stubApi(() => json([]));
    const client = makeClient();
    const { result } = renderHook(
      () => ({
        organizations: useOrganizations(),
        contacts: useContacts(),
        deals: useDeals(),
        dashboard: useDashboard(),
        search: useSearch('acme'),
        stages: useStages(),
      }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => expect(result.current.dashboard.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.search.isSuccess).toBe(true));

    await act(() => refreshAll(client));
    await waitFor(() => expect(requestsTo(fetch, '/api/dashboard')).toBe(2));
    expect(requestsTo(fetch, '/api/organizations')).toBe(2);
    expect(requestsTo(fetch, '/api/contacts')).toBe(2);
    expect(requestsTo(fetch, '/api/deals')).toBe(2);
    expect(requestsTo(fetch, '/api/search?q=acme')).toBe(2);
    expect(requestsTo(fetch, '/api/stages')).toBe(1);
  });

  it('a search for nothing asks the server for nothing', () => {
    const fetch = stubApi();
    const { result } = renderHook(() => useSearch(''), { wrapper: wrapperFor(makeClient()) });
    expect(result.current.fetchStatus).toBe('idle');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('the team time', () => {
  it("asks /me for the signed-in person and the team's today and now", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(
      async () => new Response(JSON.stringify(ME), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useMe(), { wrapper: wrapperFor(makeClient()) });
    await waitFor(() => expect(result.current.data).toEqual(ME));
    expect(fetch.mock.calls[0][0]).toBe('/api/me');
  });

  it('gives the today and now from the loaded /me', () => {
    const client = makeClient();
    client.setQueryData(keys.me, ME);
    const { result } = renderHook(() => useTeamTime(), { wrapper: wrapperFor(client) });
    expect(result.current).toEqual({ today: '2026-12-16', now: '2026-12-16T10:30' });
  });

  it('refuses to give a time before /me has loaded', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    expect(() => renderHook(() => useTeamTime(), { wrapper: wrapperFor(makeClient()) })).toThrow(
      'The sign-in gate loads the team time before any page renders.',
    );
  });
});
