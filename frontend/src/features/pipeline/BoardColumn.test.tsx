import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { StageKey } from '../../api/types';
import type { Totals } from '../../lib/deals';
import { renderWithData } from '../../test/renderWithData';
import { BoardColumn } from './BoardColumn';

const PROPOSAL_TOTALS: Totals = { count: 2, value: 125500, expected: 62750 };

interface ColumnOptions {
  stage?: StageKey;
  label?: string;
  open?: boolean;
  totals?: Totals;
  onAdd?: (stage: StageKey) => void;
}

function renderColumn({
  stage = 'proposal',
  label = 'Proposal',
  open = true,
  totals = PROPOSAL_TOTALS,
  onAdd = vi.fn(),
}: ColumnOptions = {}) {
  renderWithData(
    <BoardColumn stage={stage} label={label} open={open} totals={totals} onAdd={onAdd}>
      <p>Renewal card</p>
    </BoardColumn>,
  );
  return screen.getByRole('region', { name: label });
}

describe('BoardColumn', () => {
  it('shows the stage name, its deal count and its total value', () => {
    const column = renderColumn();
    expect(within(column).getByText('Proposal')).toBeInTheDocument();
    expect(within(column).getByText('2')).toBeInTheDocument();
    expect(within(column).getByText('$125,500')).toBeInTheDocument();
  });

  it('shows the expected revenue on an open stage', () => {
    const column = renderColumn();
    expect(within(column).getByText('Expected $62,750')).toBeInTheDocument();
  });

  it('says Closed and won on the won column, with no expected revenue', () => {
    const column = renderColumn({
      stage: 'won',
      label: 'Won',
      open: false,
      totals: { count: 1, value: 20000, expected: 20000 },
    });
    expect(within(column).getByText('Closed and won')).toBeInTheDocument();
    expect(within(column).queryByText(/Expected/)).not.toBeInTheDocument();
  });

  it('says Closed and lost on the lost column', () => {
    const column = renderColumn({
      stage: 'lost',
      label: 'Lost',
      open: false,
      totals: { count: 1, value: 5000, expected: 0 },
    });
    expect(within(column).getByText('Closed and lost')).toBeInTheDocument();
  });

  it('shows the deals it holds', () => {
    const column = renderColumn();
    expect(within(column).getByText('Renewal card')).toBeInTheDocument();
  });

  it('starts a new deal in its stage when its Add deal button is pressed', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const column = renderColumn({ onAdd });
    await user.click(within(column).getByRole('button', { name: 'Add deal' }));
    expect(onAdd).toHaveBeenCalledWith('proposal');
  });
});
