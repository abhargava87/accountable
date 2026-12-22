import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueryKey } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router';
import { keys } from '../../api/queries';
import type { Deal } from '../../api/types';
import { ACME, MAYA, ORDER, STAGES } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { DealsPage } from './DealsPage';

const NOW = new Date('2026-12-16T09:00:00');

function deal(overrides: Partial<Deal> & Pick<Deal, 'id' | 'name' | 'stage'>): Deal {
  return {
    value: 1000,
    probability: 10,
    close_date: '2027-01-15',
    position: 0,
    organization: null,
    main_contact: null,
    activity_count: 0,
    added_by: null,
    ...overrides,
  };
}

const RENEWAL = ORDER;
const PILOT = deal({
  id: 8,
  name: 'Pilot',
  stage: 'new',
  value: 8000,
  probability: 10,
  close_date: '2026-12-10',
  activity_count: 2,
});
const STORE = deal({
  id: 9,
  name: 'Store fit-out',
  stage: 'won',
  value: 20000,
  probability: 100,
  close_date: '2026-12-02',
  organization: { id: 2, name: 'Northwind Foods' },
  main_contact: { id: 2, name: 'Sam Lee' },
});
const OLD_QUOTE = deal({
  id: 10,
  name: 'Old quote',
  stage: 'lost',
  value: 5000,
  probability: 0,
  close_date: '2026-11-04',
  organization: { id: 2, name: 'Northwind Foods' },
  main_contact: { id: 2, name: 'Sam Lee' },
});
const DEALS: Deal[] = [RENEWAL, PILOT, STORE, OLD_QUOTE];

const SEED: [QueryKey, unknown][] = [
  [keys.deals, DEALS],
  [keys.stages, STAGES],
  [keys.organizations, [ACME]],
  [keys.contacts, [MAYA]],
];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

// The page's own list is refetched after a delete, so answer with the deals as they stand.
function stubApi(deleteResponse: () => Response = () => new Response(null, { status: 204 })) {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === 'DELETE' ? deleteResponse() : json(DEALS),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function renderDeals(seed: [QueryKey, unknown][] = SEED) {
  return renderWithData(
    <Routes>
      <Route path="/" element={<DealsPage />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
    </Routes>,
    seed,
  );
}

function rowFor(name: string) {
  return screen.getByRole('row', { name: new RegExp(name) });
}

// The names in the table, top to bottom, without the header row.
function rowNames() {
  return within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
}

describe('DealsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('lists each deal with its organization, main contact, stage, value, probability and close date', () => {
    renderDeals();
    const cells = within(rowFor('Renewal')).getAllByRole('cell').slice(0, -1);
    expect(cells.map((cell) => cell.textContent)).toEqual([
      'Renewal',
      'Acme Corp',
      'Maya Chen',
      'Proposal',
      '$12,500',
      '50%',
      'Dec 30, 2026',
    ]);
  });

  it('sorts by close date, earliest first, when the page opens', () => {
    renderDeals();
    expect(rowNames()).toEqual(['Old quote', 'Store fit-out', 'Pilot', 'Renewal']);
  });

  it('marks an open deal past its close date with a Late pill, and no closed deal', () => {
    renderDeals();
    expect(within(rowFor('Pilot')).getByText('Late')).toBeInTheDocument();
    expect(within(rowFor('Store fit-out')).queryByText('Late')).not.toBeInTheDocument();
    expect(within(rowFor('Renewal')).queryByText('Late')).not.toBeInTheDocument();
  });

  it('says No organization and No contact where those were deleted', () => {
    renderDeals();
    expect(within(rowFor('Pilot')).getByText('No organization')).toBeInTheDocument();
    expect(within(rowFor('Pilot')).getByText('No contact')).toBeInTheDocument();
  });

  it('says so when there are no deals yet', () => {
    renderDeals([[keys.deals, []]]);
    expect(screen.getByText('No deals yet. Add one to start.')).toBeInTheDocument();
  });

  it('finds deals by the name of their organization, ignoring case', async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'ACME');
    expect(rowNames()).toEqual(['Renewal']);
  });

  it('finds deals by the name of their main contact', async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'sam lee');
    expect(rowNames()).toEqual(['Old quote', 'Store fit-out']);
  });

  it('says what the search matched nothing for', async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'zzz');
    expect(screen.getByText('No deals match "zzz".')).toBeInTheDocument();
  });

  it('sorts a column when its heading is clicked', async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Value' }));
    expect(rowNames()).toEqual(['Old quote', 'Pilot', 'Renewal', 'Store fit-out']);
  });

  it('sorts by organization name, with a deal that has none first', async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Organization' }));
    expect(rowNames()).toEqual(['Pilot', 'Renewal', 'Store fit-out', 'Old quote']);
  });

  it('sorts by main contact name, with a deal that has none first', async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Main contact' }));
    expect(rowNames()).toEqual(['Pilot', 'Renewal', 'Store fit-out', 'Old quote']);
  });

  it('sorts stages in pipeline order, not alphabetically', async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Stage' }));
    expect(rowNames()).toEqual(['Pilot', 'Renewal', 'Store fit-out', 'Old quote']);
  });

  it("opens the deal's page when its row is clicked", async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.click(within(rowFor('Renewal')).getByRole('cell', { name: 'Renewal' }));
    expect(await screen.findByText('Deal page')).toBeInTheDocument();
  });

  it('opens the add form from the header, and closes it without saving', async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    const dialog = screen.getByRole('dialog', { name: 'Add deal' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it("opens the edit form with the deal's current name", async () => {
    const user = userEvent.setup();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Edit Renewal' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit deal' });
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('Renewal');
  });

  it('deletes a deal once the user confirms', async () => {
    const user = userEvent.setup();
    const fetch = stubApi();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Delete Renewal' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Renewal?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(fetch).toHaveBeenCalledWith('/api/deals/7', expect.objectContaining({ method: 'DELETE' }));
  });

  it('warns how many timeline entries go with a deal being deleted', async () => {
    const user = userEvent.setup();
    stubApi();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Delete Pilot' }));
    expect(
      screen.getByText("The 2 timeline entries on this deal are deleted too. This can't be undone."),
    ).toBeInTheDocument();
  });

  it('keeps the deal when the delete is cancelled', async () => {
    const user = userEvent.setup();
    const fetch = stubApi();
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Delete Renewal' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows why a deal could not be deleted, inside the confirmation', async () => {
    const user = userEvent.setup();
    stubApi(() => json({ detail: 'The database is locked.' }, 500));
    renderDeals();
    await user.click(screen.getByRole('button', { name: 'Delete Renewal' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is locked.');
    expect(screen.getByRole('dialog', { name: 'Delete Renewal?' })).toBeInTheDocument();
  });
});
