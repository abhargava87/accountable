import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Segmented, type SegmentOption } from './Segmented';

type Status = 'all' | 'lead' | 'customer';

const OPTIONS: SegmentOption<Status>[] = [
  { value: 'all', label: 'All', count: 24 },
  { value: 'lead', label: 'Lead', count: 12 },
  { value: 'customer', label: 'Customer', count: 4 },
];

function renderFilter(value: Status = 'all', onChange = vi.fn()) {
  render(<Segmented<Status> label="Filter contacts by status" value={value} options={OPTIONS} onChange={onChange} />);
  return onChange;
}

describe('Segmented', () => {
  it('shows each option with its count, in a group with the given name', () => {
    renderFilter();
    const group = screen.getByRole('group', { name: 'Filter contacts by status' });
    expect(
      within(group)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['All 24', 'Lead 12', 'Customer 4']);
  });

  it('marks only the chosen option as pressed', () => {
    renderFilter('lead');
    expect(screen.getByRole('button', { name: 'Lead 12' })).toBePressed();
    expect(screen.getByRole('button', { name: 'All 24' })).not.toBePressed();
  });

  it('reports the option that is clicked', async () => {
    const user = userEvent.setup();
    const onChange = renderFilter();
    await user.click(screen.getByRole('button', { name: 'Customer 4' }));
    expect(onChange).toHaveBeenCalledWith('customer');
  });
});
