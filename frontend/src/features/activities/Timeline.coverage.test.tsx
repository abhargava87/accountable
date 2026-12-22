import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { entry } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { Timeline } from './Timeline';

const NOTE = entry({ id: 9, description: 'Called about the renewal' });

function renderTimeline(entries = [NOTE], handlers: { onEdit?: Mock; onDelete?: Mock } = {}) {
  return renderWithData(
    <Timeline
      entries={entries}
      emptyMessage="No activity yet."
      onEdit={handlers.onEdit ?? vi.fn()}
      onDelete={handlers.onDelete ?? vi.fn()}
    />,
  );
}

describe('Timeline, the parts the main timeline tests leave out', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows a follow-up more than a week away with its date and no urgency', () => {
    renderTimeline([entry({ id: 10, follow_up_date: '2027-01-05' })]);
    expect(screen.getByText('Follow-up Jan 5, 2027')).toBeInTheDocument();
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
  });

  it('asks for the entry when its edit button is pressed', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    renderTimeline([NOTE], { onEdit });
    await user.click(within(screen.getByRole('listitem')).getByRole('button', { name: 'Edit activity' }));
    expect(onEdit).toHaveBeenCalledWith(NOTE);
  });

  it('asks for the entry when its delete button is pressed', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    renderTimeline([NOTE], { onDelete });
    await user.click(within(screen.getByRole('listitem')).getByRole('button', { name: 'Delete activity' }));
    expect(onDelete).toHaveBeenCalledWith(NOTE);
  });

  it('saves a Done tick straight away', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () => new Response(JSON.stringify(NOTE), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    vi.stubGlobal('fetch', fetch);
    renderTimeline();
    await user.click(screen.getByRole('checkbox', { name: 'Done' }));
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ done: true });
  });

  it("judges follow-ups against the team's today, not the browser's", () => {
    // The browser's clock is in January. The team's day is 16 December, so a follow-up on 20 December is coming up.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-10T09:00:00'));
    renderWithData(
      <Timeline
        entries={[entry({ id: 11, follow_up_date: '2026-12-20' })]}
        emptyMessage="No activity yet."
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText('Follow-up Dec 20, 2026')).toBeInTheDocument();
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
  });
});
