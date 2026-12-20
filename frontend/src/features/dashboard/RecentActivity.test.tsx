import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { RecentEntry } from '../../api/types';
import { renderWithData } from '../../test/renderWithData';
import { RecentActivityPanel } from './RecentActivity';

const ENTRIES: RecentEntry[] = [
  {
    id: 21,
    kind: 'stage_change',
    description: 'Moved from Proposal to Negotiation',
    record_type: 'deal',
    record_id: 7,
    record_name: 'Calder records upgrade',
    occurred_at: '2026-12-16T10:42:00',
  },
  {
    id: 22,
    kind: 'email',
    description: 'Sent pricing for the three-year option.',
    record_type: 'contact',
    record_id: 3,
    record_name: 'Priya Shah',
    occurred_at: '2026-12-15T16:20:00',
  },
  {
    id: 23,
    kind: 'call',
    description: 'Left a voicemail about the renewal.',
    record_type: 'contact',
    record_id: 1,
    record_name: 'Maya Chen',
    occurred_at: '2026-12-15T09:05:00',
  },
  {
    id: 24,
    kind: 'note',
    description: 'Budget is set for January.',
    record_type: 'deal',
    record_id: null,
    record_name: 'Old renewal',
    occurred_at: '2026-12-14T08:00:00',
  },
];

describe('recent activity', () => {
  it('lists the entries in the order given, each with its description and the time it happened', () => {
    renderWithData(<RecentActivityPanel entries={ENTRIES} />);
    const panel = screen.getByRole('region', { name: 'Recent activity' });
    const rows = within(panel).getAllByRole('listitem');
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent('Moved from Proposal to Negotiation');
    expect(rows[0]).toHaveTextContent('Dec 16, 2026, 10:42 AM');
    expect(rows[1]).toHaveTextContent('Sent pricing for the three-year option.');
    expect(rows[1]).toHaveTextContent('Dec 15, 2026, 4:20 PM');
  });

  it('links each entry to its record, and shows the name alone when the record is gone', () => {
    renderWithData(<RecentActivityPanel entries={ENTRIES} />);
    const panel = screen.getByRole('region', { name: 'Recent activity' });
    expect(within(panel).getByRole('link', { name: 'Calder records upgrade' })).toHaveAttribute('href', '/deals/7');
    expect(within(panel).getByRole('link', { name: 'Priya Shah' })).toHaveAttribute('href', '/contacts/3');
    expect(within(panel).getByText('Old renewal')).toBeInTheDocument();
    expect(within(panel).queryByRole('link', { name: 'Old renewal' })).toBeNull();
  });

  it('gives each kind of entry its own icon, and marks only the stage changes', () => {
    renderWithData(<RecentActivityPanel entries={ENTRIES} />);
    const panel = screen.getByRole('region', { name: 'Recent activity' });
    const rows = within(panel).getAllByRole('listitem');
    expect(rows[0].querySelector('svg')).toHaveClass('lucide-arrow-right');
    expect(rows[1].querySelector('svg')).toHaveClass('lucide-mail');
    expect(rows[2].querySelector('svg')).toHaveClass('lucide-phone');
    expect(rows[3].querySelector('svg')).toHaveClass('lucide-notebook-pen');

    expect(rows[0].querySelector('.act-icon.is-stage')).not.toBeNull();
    expect(panel.querySelectorAll('.act-icon.is-stage')).toHaveLength(1);
  });

  it('says so when nothing has been logged yet', () => {
    renderWithData(<RecentActivityPanel entries={[]} />);
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).toBeNull();
  });
});
