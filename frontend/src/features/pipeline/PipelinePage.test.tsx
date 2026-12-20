import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueryKey } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router';
import { keys } from '../../api/queries';
import type { Deal } from '../../api/types';
import { ACME, MAYA, ORDER, STAGES } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { PipelinePage } from './PipelinePage';

const NOW = new Date('2026-12-16T09:00:00');

const PILOT: Deal = {
  ...ORDER,
  id: 8,
  name: 'Pilot',
  stage: 'new',
  value: 8000,
  probability: 10,
  close_date: '2026-12-10',
  organization: null,
};
const STORE: Deal = {
  ...ORDER,
  id: 9,
  name: 'Store fit-out',
  stage: 'won',
  value: 20000,
  probability: 100,
  close_date: '2026-12-02',
};
const DEALS: Deal[] = [ORDER, PILOT, STORE];
const SEED: [QueryKey, unknown][] = [
  [keys.stages, STAGES],
  [keys.deals, DEALS],
  [keys.organizations, [ACME]],
  [keys.contacts, [MAYA]],
];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

// Answers the requests the board makes: the stages, the deals, a move and a new deal.
function stubApi() {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST' && url.endsWith('/move')) return json({ ...ORDER, stage: 'negotiation', position: 0 });
    if (init?.method === 'POST') return json(ORDER, 201);
    if (url.endsWith('/stages')) return json(STAGES);
    if (url.endsWith('/deals')) return json(DEALS);
    return json([]);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function renderPipeline(seed: [QueryKey, unknown][] = SEED) {
  return renderWithData(
    <Routes>
      <Route path="/" element={<PipelinePage />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
    </Routes>,
    seed,
  );
}

function column(label: string) {
  return screen.getByRole('region', { name: label });
}

// The page header comes before the columns, so its Add deal button is the first one on the page.
function headerAddButton() {
  return screen.getAllByRole('button', { name: 'Add deal' })[0];
}

describe('PipelinePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows the header and one column for each stage, in stage order', () => {
    renderPipeline();
    expect(screen.getByRole('heading', { name: 'Pipeline' })).toBeInTheDocument();
    expect(screen.getByText('Drag a card to change its stage.')).toBeInTheDocument();
    const stageColumns = screen
      .getAllByRole('region')
      .map((region) => region.getAttribute('aria-label'))
      .filter((label) => STAGES.some((stage) => stage.label === label));
    expect(stageColumns).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']);
  });

  it('shows each deal in the column of its stage', () => {
    renderPipeline();
    expect(within(column('Proposal')).getByRole('button', { name: /Renewal/ })).toBeInTheDocument();
    expect(within(column('New')).getByRole('button', { name: /Pilot/ })).toBeInTheDocument();
    expect(within(column('Won')).getByRole('button', { name: /Store fit-out/ })).toBeInTheDocument();
  });

  it('shows the columns once the stages have loaded', async () => {
    stubApi();
    renderPipeline([
      [keys.deals, DEALS],
      [keys.organizations, [ACME]],
      [keys.contacts, [MAYA]],
    ]);
    expect(screen.queryByRole('region', { name: 'New' })).not.toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'New' })).toBeInTheDocument();
  });

  it('shows the columns empty until the deals have loaded', async () => {
    stubApi();
    renderPipeline([
      [keys.stages, STAGES],
      [keys.organizations, [ACME]],
      [keys.contacts, [MAYA]],
    ]);
    expect(within(column('Proposal')).queryByRole('button', { name: /Renewal/ })).not.toBeInTheDocument();
    expect(await within(column('Proposal')).findByRole('button', { name: /Renewal/ })).toBeInTheDocument();
  });

  it('opens a new deal in the New stage from the header button', async () => {
    const user = userEvent.setup();
    stubApi();
    renderPipeline();
    await user.click(headerAddButton());
    const dialog = screen.getByRole('dialog', { name: 'Add deal' });
    expect(within(dialog).getByRole('combobox', { name: 'Stage' })).toHaveTextContent('New');
  });

  it('opens a new deal in the stage of the column whose Add deal button was pressed', async () => {
    const user = userEvent.setup();
    stubApi();
    renderPipeline();
    await user.click(within(column('Negotiation')).getByRole('button', { name: 'Add deal' }));
    const dialog = screen.getByRole('dialog', { name: 'Add deal' });
    expect(within(dialog).getByRole('combobox', { name: 'Stage' })).toHaveTextContent('Negotiation');
  });

  it("saves a deal added from a column into that column's stage", async () => {
    const user = userEvent.setup();
    const fetch = stubApi();
    renderPipeline();
    await user.click(within(column('Negotiation')).getByRole('button', { name: 'Add deal' }));
    const dialog = screen.getByRole('dialog', { name: 'Add deal' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Bluepeak annual license');
    await user.click(within(dialog).getByRole('combobox', { name: 'Organization' }));
    await user.click(await screen.findByRole('option', { name: ACME.name }));
    await user.click(within(dialog).getByRole('combobox', { name: 'Main contact' }));
    await user.click(await screen.findByRole('option', { name: MAYA.name }));
    await user.click(within(dialog).getByRole('button', { name: 'Add deal' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const post = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ stage: 'negotiation' });
  });

  it('moves a card with the keyboard, and saves the move', async () => {
    const user = userEvent.setup();
    const fetch = stubApi();
    renderPipeline();
    screen.getByRole('button', { name: /Renewal/ }).focus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowRight}');
    await user.keyboard(' ');
    await vi.waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/deals/7/move', expect.objectContaining({ method: 'POST' })),
    );
    const move = fetch.mock.calls.find(([url]) => String(url).endsWith('/move'));
    expect(JSON.parse(String(move?.[1]?.body))).toEqual({ stage: 'negotiation', position: 0 });
  });

  it("opens the deal's page when its card is clicked", async () => {
    const user = userEvent.setup();
    renderPipeline();
    await user.click(screen.getByRole('button', { name: /Renewal/ }));
    expect(await screen.findByText('Deal page')).toBeInTheDocument();
  });
});
