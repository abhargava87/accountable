import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import { keys } from '../../api/queries';
import type { DealDetail } from '../../api/types';
import { ACME, MAYA, ME, ORDER, STAGES, entry } from '../../test/fixtures';
import { DealPage } from './DealPage';

const NOW = new Date('2026-12-16T09:00:00');

const RENEWAL: DealDetail = {
  ...ORDER,
  timeline: [
    entry({
      id: 31,
      kind: 'call',
      description: 'Walked Maya through the renewal options',
      occurred_at: '2026-12-15T15:00:00',
      deal_id: 7,
      deal_name: 'Renewal',
    }),
    entry({
      id: 30,
      kind: 'stage_change',
      description: 'Moved from Qualified to Proposal',
      occurred_at: '2026-12-10T09:00:00',
      deal_id: 7,
      contact_id: null,
    }),
  ],
};

const SEED: [QueryKey, unknown][] = [
  [keys.deal(7), RENEWAL],
  [keys.stages, STAGES],
  [keys.organizations, [ACME]],
  [keys.contacts, [MAYA]],
];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

// A GET (the page's own load, and the refetch after a save) gets `load`. Anything else is a save, and gets `save`.
function stubFetch({
  load = () => json(RENEWAL),
  save = () => json(RENEWAL),
}: {
  load?: () => Response | Promise<Response>;
  save?: () => Response | Promise<Response>;
} = {}) {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => (init?.method === 'GET' ? load() : save()));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function sentRequest(fetch: Mock, method: string) {
  const call = fetch.mock.calls.find(([, init]) => init?.method === method);
  return { url: call?.[0], body: JSON.parse(String(call?.[1]?.body)) };
}

// The page is reached at /deals/7, as the router would open it.
function renderDealPage(seed: [QueryKey, unknown][] = SEED) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  // The team's time is loaded before any page, as the sign-in gate does.
  for (const [key, data] of [[keys.me, ME] as [QueryKey, unknown], ...seed]) client.setQueryData(key, data);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/deals/7']}>
        <Routes>
          <Route path="/deals/:id" element={<DealPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// The value shown beside a detail's label, such as the close date beside "Close date".
function detail(label: string): HTMLElement {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;
}

describe('DealPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows the deal's name, stage and value in its header", () => {
    renderDealPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Renewal' })).toBeInTheDocument();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Proposal')).toBeInTheDocument();
    expect(within(header).getByText('$12,500')).toBeInTheDocument();
  });

  it('shows the value, probability and close date in the details', () => {
    renderDealPage();
    expect(detail('Value')).toHaveTextContent('$12,500');
    expect(detail('Probability')).toHaveTextContent('50%');
    expect(detail('Close date')).toHaveTextContent('Dec 30, 2026');
  });

  it('links to the organization and the main contact', () => {
    renderDealPage();
    expect(screen.getByRole('link', { name: 'Acme Corp' })).toHaveAttribute('href', '/organizations/1');
    expect(screen.getByRole('link', { name: 'Maya Chen' })).toHaveAttribute('href', '/contacts/1');
  });

  it('says No organization and No contact where those were deleted', () => {
    renderDealPage([[keys.deal(7), { ...RENEWAL, organization: null, main_contact: null }], ...SEED.slice(1)]);
    expect(detail('Organization')).toHaveTextContent('No organization');
    expect(detail('Main contact')).toHaveTextContent('No contact');
  });

  // Lateness is judged against the team's day, so the team's day here is past the close date (30 December).
  const TEAM_IN_JANUARY = { ...ME, today: '2027-01-05', now: '2027-01-05T09:00' };

  it('marks an open deal past its close date with a Late pill', () => {
    renderDealPage([[keys.me, TEAM_IN_JANUARY], ...SEED]);
    expect(within(detail('Close date')).getByText('Late')).toBeInTheDocument();
  });

  it('does not mark a won deal late, even when its close date has passed', () => {
    renderDealPage([[keys.me, TEAM_IN_JANUARY], [keys.deal(7), { ...RENEWAL, stage: 'won' }], ...SEED.slice(1)]);
    expect(within(detail('Close date')).queryByText('Late')).not.toBeInTheDocument();
  });

  it("shows the deal's timeline with a Log activity button", () => {
    renderDealPage();
    expect(screen.getByRole('heading', { name: 'Timeline' })).toBeInTheDocument();
    expect(screen.getByText('Walked Maya through the renewal options')).toBeInTheDocument();
    expect(screen.getByText('Moved from Qualified to Proposal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log activity' })).toBeInTheDocument();
  });

  it('logs an activity against this deal from its timeline', async () => {
    const user = userEvent.setup();
    const fetch = stubFetch({ save: () => json(entry({ id: 40 }), 201) });
    renderDealPage();
    await user.click(screen.getByRole('button', { name: 'Log activity' }));
    const dialog = screen.getByRole('dialog', { name: 'Log activity' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Description' }), 'Sent the quote');
    await user.click(within(dialog).getByRole('button', { name: 'Log activity' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequest(fetch, 'POST').body).toMatchObject({ deal_id: 7 });
  });

  it('loads the deal named in the address', async () => {
    const fetch = stubFetch();
    renderDealPage([]);
    expect(await screen.findByRole('heading', { level: 1, name: 'Renewal' })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith('/api/deals/7', expect.anything());
  });

  it('says Deal not found when the deal does not exist', async () => {
    stubFetch({ load: () => json({ detail: 'Deal not found.' }, 404) });
    renderDealPage([]);
    expect(await screen.findByText('Deal not found.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Deal' })).toBeInTheDocument();
  });

  it("shows the server's message when the deal cannot be loaded", async () => {
    stubFetch({ load: () => json({ detail: 'The database is locked.' }, 500) });
    renderDealPage([]);
    expect(await screen.findByText('The database is locked.')).toBeInTheDocument();
  });

  it('says Accountable is not running when the backend cannot be reached', async () => {
    stubFetch({ load: () => Promise.reject(new TypeError('Failed to fetch')) });
    renderDealPage([]);
    expect(
      await screen.findByText("Accountable isn't running. Start it with npm run dev, then try again."),
    ).toBeInTheDocument();
  });

  it('edits the deal from its page, and shows the saved change', async () => {
    const user = userEvent.setup();
    const fetch = stubFetch({ save: () => json({ ...RENEWAL, name: 'Renewal, expanded' }) });
    renderDealPage();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit deal' });
    const name = within(dialog).getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Renewal, expanded');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequest(fetch, 'PATCH')).toMatchObject({ url: '/api/deals/7', body: { name: 'Renewal, expanded' } });
  });
});

describe('DealPage, who added the deal', () => {
  it('shows Added by with the name in the details', async () => {
    renderDealPage([[keys.deal(7), { ...RENEWAL, added_by: 'Jane Smith' }], ...SEED.slice(1)]);
    expect(await screen.findByText('Added by Jane Smith')).toBeInTheDocument();
  });
});
