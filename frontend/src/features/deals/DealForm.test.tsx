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
    expect(screen.getByText('Enter a whole dollar amount, zero or more.')).toBeInTheDocument();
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

  it('does not send a close date for a won deal', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') return new Response(JSON.stringify(WON), { status: 200, headers: { 'Content-Type': 'application/json' } });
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
