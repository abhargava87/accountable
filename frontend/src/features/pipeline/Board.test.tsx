import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Deal } from '../../api/types';
import { ACME, STAGES } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { Board, type MoveInput } from './Board';

const TODAY = '2026-12-16';

function deal(overrides: Partial<Deal> & Pick<Deal, 'id' | 'name' | 'stage'>): Deal {
  return {
    value: 1000,
    probability: 10,
    close_date: '2027-01-15',
    position: 0,
    organization: ACME,
    main_contact: null,
    activity_count: 0,
    added_by: null,
    ...overrides,
  };
}

const DEALS: Deal[] = [
  deal({ id: 1, name: 'Renewal', stage: 'proposal', value: 12500, probability: 50, close_date: '2027-01-08' }),
  deal({
    id: 2,
    name: 'Pilot',
    stage: 'new',
    value: 8000,
    probability: 10,
    close_date: '2026-12-10',
    organization: null,
  }),
  deal({ id: 3, name: 'Store fit-out', stage: 'won', value: 20000, probability: 100, close_date: '2026-12-02' }),
  deal({ id: 4, name: 'Old quote', stage: 'lost', value: 5000, probability: 0, close_date: '2026-11-04' }),
];

function renderBoard(
  deals: Deal[] = DEALS,
  onMove: (move: MoveInput) => Promise<unknown> = () => new Promise(() => {}),
) {
  return renderWithData(<Board deals={deals} stages={STAGES} today={TODAY} onMove={onMove} onAddDeal={vi.fn()} />);
}

function column(label: string) {
  return screen.getByRole('region', { name: label });
}

describe('Board', () => {
  it('shows the summary and then the six stages in stage order', () => {
    renderBoard();
    expect(screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))).toEqual([
      'Summary',
      'New',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Won',
      'Lost',
    ]);
  });

  it('shows expected revenue on open stages only', () => {
    renderBoard();
    expect(within(column('Proposal')).getByText('Expected $6,250')).toBeInTheDocument();
    expect(within(column('New')).getByText('Expected $800')).toBeInTheDocument();
    expect(within(column('Won')).getByText('Closed and won')).toBeInTheDocument();
    expect(within(column('Won')).queryByText(/Expected/)).not.toBeInTheDocument();
    expect(within(column('Lost')).getByText('Closed and lost')).toBeInTheDocument();
  });

  it('marks a late open deal with a Late pill, and not a closed one', () => {
    renderBoard();
    expect(within(column('New')).getByText('Late')).toBeInTheDocument();
    expect(within(column('Proposal')).queryByText('Late')).not.toBeInTheDocument();
    expect(within(column('Won')).queryByText('Late')).not.toBeInTheDocument();
  });

  it('dates a closed card by when it was won or lost', () => {
    renderBoard();
    expect(within(column('Won')).getByText('Won Dec 2, 2026')).toBeInTheDocument();
    expect(within(column('Lost')).getByText('Lost Nov 4, 2026')).toBeInTheDocument();
    expect(within(column('Proposal')).getByText('Closes Jan 8, 2027')).toBeInTheDocument();
  });

  it('moves a card with the keyboard, and the totals change at once', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn(() => new Promise<unknown>(() => {}));
    renderBoard(DEALS, onMove);
    expect(within(column('Proposal')).getByText('Expected $6,250')).toBeInTheDocument();

    screen.getByRole('button', { name: /Renewal/ }).focus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowRight}');
    expect(within(column('Negotiation')).getByText('Drop here')).toBeInTheDocument();
    await user.keyboard(' ');

    expect(onMove).toHaveBeenCalledWith({ id: 1, stage: 'negotiation', position: 0 });
    expect(within(column('Negotiation')).getByRole('button', { name: /Renewal/ })).toBeInTheDocument();
    expect(within(column('Proposal')).queryByRole('button', { name: /Renewal/ })).not.toBeInTheDocument();
    // Renewal's probability is now Negotiation's usual 75%: 12,500 x 75% = 9,375, plus Pilot's 800.
    expect(screen.getByText('$10,175')).toBeInTheDocument();
    expect(within(column('Negotiation')).getByText('Expected $9,375')).toBeInTheDocument();
  });

  it('cancels a keyboard move with Escape and sends nothing', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn(() => Promise.resolve());
    renderBoard(DEALS, onMove);
    screen.getByRole('button', { name: /Renewal/ }).focus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowRight}');
    await user.keyboard('{Escape}');
    expect(onMove).not.toHaveBeenCalled();
    expect(within(column('Proposal')).getByRole('button', { name: /Renewal/ })).toBeInTheDocument();
  });

  it('puts a card back where it was, with a message, when the save fails', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn(() => Promise.reject(new Error('Deal not found.')));
    renderBoard(DEALS, onMove);
    screen.getByRole('button', { name: /Renewal/ }).focus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowRight}');
    await user.keyboard(' ');
    expect(await screen.findByRole('alert')).toHaveTextContent("The move didn't save. Deal not found.");
    await waitFor(() =>
      expect(within(column('Proposal')).getByRole('button', { name: /Renewal/ })).toBeInTheDocument(),
    );
    expect(within(column('Negotiation')).queryByRole('button', { name: /Renewal/ })).not.toBeInTheDocument();
  });

  it('takes back only the move whose save failed, while another move is still saving', async () => {
    const user = userEvent.setup();
    let failFirstSave: (error: Error) => void = () => {};
    const onMove = vi.fn(() => new Promise<unknown>(() => {}));
    onMove.mockImplementationOnce(() => new Promise<unknown>((_resolve, reject) => (failFirstSave = reject)));
    renderBoard(DEALS, onMove);

    screen.getByRole('button', { name: /Renewal/ }).focus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowRight}');
    await user.keyboard(' ');
    expect(within(column('Negotiation')).getByRole('button', { name: /Renewal/ })).toBeInTheDocument();

    screen.getByRole('button', { name: /Pilot/ }).focus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowRight}');
    await user.keyboard(' ');
    expect(within(column('Qualified')).getByRole('button', { name: /Pilot/ })).toBeInTheDocument();

    failFirstSave(new Error('Deal not found.'));
    expect(await screen.findByRole('alert')).toHaveTextContent("The move didn't save. Deal not found.");
    await waitFor(() =>
      expect(within(column('Proposal')).getByRole('button', { name: /Renewal/ })).toBeInTheDocument(),
    );
    expect(within(column('Negotiation')).queryByRole('button', { name: /Renewal/ })).not.toBeInTheDocument();
    expect(within(column('Qualified')).getByRole('button', { name: /Pilot/ })).toBeInTheDocument();
  });
});
