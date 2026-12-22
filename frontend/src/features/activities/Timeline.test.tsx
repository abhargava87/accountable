import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Timeline } from './Timeline';
import { entry } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';

function renderTimeline(entries: ReturnType<typeof entry>[], showDealNames = false) {
  return renderWithData(
    <Timeline
      entries={entries}
      showDealNames={showDealNames}
      emptyMessage="No activity yet."
      onEdit={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
}

describe('Timeline', () => {
  it('shows the entries in the order given, newest first from the server', () => {
    renderTimeline([
      entry({ id: 2, description: 'Newer note', occurred_at: '2026-12-16T09:00:00' }),
      entry({ id: 1, description: 'Older call', kind: 'call', occurred_at: '2026-12-10T09:00:00' }),
    ]);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Newer note');
    expect(items[1]).toHaveTextContent('Older call');
  });

  it('shows the empty message when there are no entries', () => {
    renderTimeline([]);
    expect(screen.getByText('No activity yet.')).toBeInTheDocument();
  });

  it('labels a deal entry with the deal name on a contact timeline', () => {
    renderTimeline([entry({ id: 3, deal_id: 7, deal_name: 'Renewal' })], true);
    expect(screen.getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/7');
  });

  it('shows a follow-up due within 7 days in Marigold', () => {
    renderTimeline([entry({ id: 4, follow_up_date: '2026-12-20' })]);
    const pill = screen.getByText('Follow-up Dec 20, 2026');
    expect(pill).toHaveClass('pill-due');
  });

  it('shows an overdue follow-up in Raspberry', () => {
    renderTimeline([entry({ id: 5, follow_up_date: '2026-12-01' })]);
    expect(screen.getByText('Overdue')).toHaveClass('pill-late');
  });

  it('shows a done follow-up as muted Done', () => {
    renderTimeline([entry({ id: 6, follow_up_date: '2026-12-01', done: true })]);
    expect(screen.getByText('Done')).toHaveClass('pill-done');
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
  });

  it('gives stage change entries no checkbox, edit or delete', () => {
    renderTimeline([
      entry({
        id: 8,
        kind: 'stage_change',
        description: 'Moved from Proposal to Negotiation',
        deal_id: 7,
        contact_id: null,
      }),
    ]);
    const item = screen.getByRole('listitem');
    expect(within(item).getByText('Moved from Proposal to Negotiation')).toBeInTheDocument();
    expect(within(item).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(item).queryByRole('button')).not.toBeInTheDocument();
  });

  it('gives other entries a checkbox, an edit button and a delete button', () => {
    renderTimeline([entry({ id: 9 })]);
    const item = screen.getByRole('listitem');
    expect(within(item).getByRole('checkbox', { name: 'Done' })).toBeInTheDocument();
    expect(within(item).getByRole('button', { name: 'Edit activity' })).toBeInTheDocument();
    expect(within(item).getByRole('button', { name: 'Delete activity' })).toBeInTheDocument();
  });

  it('says so beside the entry when ticking Done does not save', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ detail: 'The database is locked.' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
    renderTimeline([entry({ id: 9 })]);
    await user.click(screen.getByRole('checkbox', { name: 'Done' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("The change didn't save. The database is locked.");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
});

describe('Timeline, who added each entry', () => {
  it('shows Added by and the name after the time, and nothing when no one is named', () => {
    renderTimeline([entry({ id: 1, added_by: 'Jane Smith' }), entry({ id: 2, added_by: null })]);
    expect(screen.getByText('Added by Jane Smith')).toBeInTheDocument();
    expect(screen.getAllByText(/Added by/)).toHaveLength(1);
  });
});
