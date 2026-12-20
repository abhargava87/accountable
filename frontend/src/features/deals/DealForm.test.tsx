import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueryKey } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../../api/queries';
import type { Deal } from '../../api/types';
import { ACME, MAYA, ORDER, STAGES } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { DealForm } from './DealForm';

const TODAY = '2026-12-16';
const SEED: [QueryKey, unknown][] = [
  [keys.stages, STAGES],
  [keys.organizations, [ACME]],
  [keys.contacts, [MAYA]],
];

function renderForm(deal: Deal | null, onClose = vi.fn()) {
  return renderWithData(<DealForm deal={deal} onClose={onClose} today={TODAY} />, SEED);
}

async function chooseStage(user: ReturnType<typeof userEvent.setup>, stage: string) {
  await user.click(screen.getByRole('combobox', { name: 'Stage' }));
  await user.click(await screen.findByRole('option', { name: stage }));
}

const WON: Deal = { ...ORDER, id: 9, name: 'Old renewal', stage: 'won', probability: 100, close_date: '2026-12-02' };

describe('DealForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks for the required fields', async () => {
    const user = userEvent.setup();
    renderForm(null);
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument();
    expect(screen.getByText('Choose an organization.')).toBeInTheDocument();
    expect(screen.getByText('Choose a main contact.')).toBeInTheDocument();
  });

  it('saves a new deal with a blank value as $0, closing 30 days out', async () => {
    const user = userEvent.setup();
    // The form's queries refetch on mount, so each GET answers with its own list; the POST answers with the saved deal.
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
      if (init?.method === 'POST') return json(ORDER, 201);
      if (url.endsWith('/organizations')) return json([ACME]);
      if (url.endsWith('/contacts')) return json([MAYA]);
      if (url.endsWith('/stages')) return json(STAGES);
      return json([]);
    });
    vi.stubGlobal('fetch', fetch);
    const onClose = vi.fn();
    renderForm(null, onClose);
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Quick deal');
    await user.click(screen.getByRole('combobox', { name: 'Organization' }));
    await user.click(await screen.findByRole('option', { name: ACME.name }));
    await user.click(screen.getByRole('combobox', { name: 'Main contact' }));
    await user.click(await screen.findByRole('option', { name: MAYA.name }));
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    const post = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
      value: 0,
      stage: 'new',
      probability: 10,
      close_date: '2027-01-15',
    });
  });

  it('sets the usual probability when the stage changes, unless the probability was typed', async () => {
    const user = userEvent.setup();
    renderForm(null);
    const probability = screen.getByRole('textbox', { name: 'Probability' });
    expect(probability).toHaveValue('10');
    await chooseStage(user, 'Proposal');
    expect(probability).toHaveValue('50');
  });

  it('keeps a probability typed by hand when the stage changes', async () => {
    const user = userEvent.setup();
    renderForm(null);
    const probability = screen.getByRole('textbox', { name: 'Probability' });
    await user.clear(probability);
    await user.type(probability, '30');
    await chooseStage(user, 'Negotiation');
    expect(probability).toHaveValue('30');
  });

  it('shows today as the close date when the deal is won', async () => {
    const user = userEvent.setup();
    renderForm(null);
    await chooseStage(user, 'Won');
    expect(screen.getByLabelText('Close date')).toHaveValue(TODAY);
    expect(screen.getByLabelText('Close date')).toHaveAttribute('readonly');
  });

  it('sets the close date 30 days out when a won deal is reopened', async () => {
    const user = userEvent.setup();
    renderForm(WON);
    expect(screen.getByLabelText('Close date')).toHaveValue('2026-12-02');
    await chooseStage(user, 'Proposal');
    expect(screen.getByLabelText('Close date')).toHaveValue('2027-01-15');
  });

  it('sends no close date for a new open deal left blank, so the server closes it 30 days out', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
      if (init?.method === 'POST') return json(ORDER, 201);
      if (url.endsWith('/organizations')) return json([ACME]);
      if (url.endsWith('/contacts')) return json([MAYA]);
      if (url.endsWith('/stages')) return json(STAGES);
      return json([]);
    });
    vi.stubGlobal('fetch', fetch);
    const onClose = vi.fn();
    renderForm(null, onClose);
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Undated deal');
    await user.click(screen.getByRole('combobox', { name: 'Organization' }));
    await user.click(await screen.findByRole('option', { name: ACME.name }));
    await user.click(screen.getByRole('combobox', { name: 'Main contact' }));
    await user.click(await screen.findByRole('option', { name: MAYA.name }));
    await user.clear(screen.getByLabelText('Close date'));
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    const post = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toHaveProperty('close_date', null);
  });

  it('asks for a close date on an open deal being edited', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () => new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    vi.stubGlobal('fetch', fetch);
    renderForm(ORDER);
    await user.clear(screen.getByLabelText('Close date'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a close date.')).toBeInTheDocument();
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(false);
  });

  it('saves an edited deal with a blank value as $0', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH')
        return new Response(JSON.stringify(ORDER), { status: 200, headers: { 'Content-Type': 'application/json' } });
      return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    vi.stubGlobal('fetch', fetch);
    const onClose = vi.fn();
    renderForm(ORDER, onClose);
    await user.clear(screen.getByLabelText('Value'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({ value: 0 });
  });

  it('does not send a close date for a won deal', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH')
        return new Response(JSON.stringify(WON), { status: 200, headers: { 'Content-Type': 'application/json' } });
      return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    vi.stubGlobal('fetch', fetch);
    const onClose = vi.fn();
    renderForm(WON, onClose);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(JSON.parse(String(patch?.[1]?.body))).not.toHaveProperty('close_date');
  });
});
