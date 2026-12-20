import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { entry } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { ActivitySection } from './ActivitySection';

const CALL = entry({ id: 1, kind: 'call', description: 'Called about the renewal', contact_id: 1 });
const DEAL_MOVE = entry({
  id: 2,
  kind: 'stage_change',
  description: 'Moved from Proposal to Negotiation',
  deal_id: 7,
  deal_name: 'Renewal',
  contact_id: null,
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function stubFetch(respond: (method: string | undefined) => Response) {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => respond(init?.method));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function sentRequest(fetch: Mock, method: string) {
  const call = fetch.mock.calls.find(([, init]) => init?.method === method);
  return { url: call?.[0], body: JSON.parse(String(call?.[1]?.body)) };
}

function renderSection(
  entries = [CALL],
  parent: { contactId: number } | { dealId: number } = { contactId: 1 },
  showDealNames = false,
) {
  return renderWithData(<ActivitySection parent={parent} entries={entries} showDealNames={showDealNames} />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ActivitySection', () => {
  it('shows the timeline with its entries and a Log activity button', () => {
    renderSection();
    expect(screen.getByRole('heading', { name: 'Timeline' })).toBeInTheDocument();
    expect(screen.getByText('Called about the renewal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log activity' })).toBeInTheDocument();
  });

  it('says so when nothing has been logged yet', () => {
    renderSection([]);
    expect(screen.getByText('No activity yet. Log a note, call or email to start.')).toBeInTheDocument();
  });

  it('logs a new activity against the contact from the Log activity button', async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => json(CALL, 201));
    renderSection();
    await user.click(screen.getByRole('button', { name: 'Log activity' }));
    const dialog = screen.getByRole('dialog', { name: 'Log activity' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Description' }), 'Sent the quote');
    await user.click(within(dialog).getByRole('button', { name: 'Log activity' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequest(fetch, 'POST').body).toMatchObject({
      contact_id: 1,
      kind: 'note',
      description: 'Sent the quote',
    });
  });

  it('logs against the deal when the section belongs to a deal', async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => json(CALL, 201));
    renderSection([], { dealId: 7 });
    await user.click(screen.getByRole('button', { name: 'Log activity' }));
    const dialog = screen.getByRole('dialog', { name: 'Log activity' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Description' }), 'Sent the quote');
    await user.click(within(dialog).getByRole('button', { name: 'Log activity' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequest(fetch, 'POST').body).toMatchObject({ deal_id: 7 });
  });

  it('opens an entry for editing with its current text', async () => {
    const user = userEvent.setup();
    renderSection();
    await user.click(screen.getByRole('button', { name: 'Edit activity' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit activity' });
    expect(within(dialog).getByRole('textbox', { name: 'Description' })).toHaveValue('Called about the renewal');
  });

  it('saves the edited entry', async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => json(CALL));
    renderSection();
    await user.click(screen.getByRole('button', { name: 'Edit activity' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit activity' });
    const description = within(dialog).getByRole('textbox', { name: 'Description' });
    await user.clear(description);
    await user.type(description, 'Called about the renewal and the quote');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequest(fetch, 'PATCH')).toMatchObject({
      url: '/api/activities/1',
      body: { description: 'Called about the renewal and the quote' },
    });
  });

  it('deletes an entry once the user confirms', async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => new Response(null, { status: 204 }));
    renderSection();
    await user.click(screen.getByRole('button', { name: 'Delete activity' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this activity?' });
    expect(within(dialog).getByText("This can't be undone.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(fetch).toHaveBeenCalledWith('/api/activities/1', expect.objectContaining({ method: 'DELETE' }));
  });

  it('keeps the entry when the delete is cancelled', async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => new Response(null, { status: 204 }));
    renderSection();
    await user.click(screen.getByRole('button', { name: 'Delete activity' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Called about the renewal')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows why an entry could not be deleted, inside the confirmation', async () => {
    const user = userEvent.setup();
    stubFetch(() => json({ detail: 'The database is locked.' }, 500));
    renderSection();
    await user.click(screen.getByRole('button', { name: 'Delete activity' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is locked.');
    expect(screen.getByRole('dialog', { name: 'Delete this activity?' })).toBeInTheDocument();
  });

  it('links a deal entry to its deal when the section shows deal names', () => {
    renderSection([DEAL_MOVE], { contactId: 1 }, true);
    expect(screen.getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/7');
  });
});
