import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { TimelineEntry } from '../../api/types';
import { entry } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { ActivityDialog } from './ActivityDialog';

// The browser's clock. It is an hour behind the team's time (10:30, from the signed-in person's /me), which the dialog uses.
const NOW = new Date('2026-12-16T09:30:00');

const SAVED = entry({ id: 40, description: 'Sent the quote' });
const CALL: TimelineEntry = entry({
  id: 3,
  kind: 'call',
  description: 'Called about the renewal',
  occurred_at: '2026-12-16T10:30:00',
  follow_up_date: '2026-12-20',
  done: false,
  contact_id: 1,
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

// Answers every request the same way, and returns the mock so the test can read what was sent.
function stubFetch(respond: () => Response | Promise<Response>) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => respond());
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function sentRequest(fetch: Mock, method: string) {
  const call = fetch.mock.calls.find(([, init]) => init?.method === method);
  return { url: call?.[0], body: JSON.parse(String(call?.[1]?.body)) };
}

function renderLogDialog(parent: { contactId: number } | { dealId: number } = { contactId: 1 }) {
  const onClose = vi.fn();
  renderWithData(<ActivityDialog onClose={onClose} parent={parent} activity={null} />);
  return onClose;
}

function renderEditDialog(activity: TimelineEntry) {
  const onClose = vi.fn();
  renderWithData(<ActivityDialog onClose={onClose} parent={{ contactId: 1 }} activity={activity} />);
  return onClose;
}

describe('ActivityDialog', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe('logging a new activity', () => {
    it("opens as Log activity, with a note and the team's current time, not the browser's", () => {
      renderLogDialog();
      expect(screen.getByRole('dialog', { name: 'Log activity' })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Note');
      expect(screen.getByLabelText('When')).toHaveValue('2026-12-16T10:30');
    });

    it('offers no Done tick until an activity is being edited', () => {
      renderLogDialog();
      expect(screen.queryByRole('checkbox', { name: 'Done' })).not.toBeInTheDocument();
    });

    it('asks for a description before it saves', async () => {
      const user = userEvent.setup();
      const fetch = stubFetch(() => json(SAVED, 201));
      renderLogDialog();
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      expect(await screen.findByText('Enter a description.')).toBeInTheDocument();
      expect(fetch).not.toHaveBeenCalled();
    });

    it('logs a note against the contact, with the description trimmed and no time sent', async () => {
      const user = userEvent.setup();
      const fetch = stubFetch(() => json(SAVED, 201));
      const onClose = renderLogDialog({ contactId: 1 });
      await user.type(screen.getByRole('textbox', { name: 'Description' }), '  Sent the quote  ');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(sentRequest(fetch, 'POST')).toEqual({
        url: '/api/activities',
        body: { kind: 'note', description: 'Sent the quote', contact_id: 1, follow_up_date: null },
      });
    });

    it('logs against the deal when the activity belongs to a deal', async () => {
      const user = userEvent.setup();
      const fetch = stubFetch(() => json(SAVED, 201));
      const onClose = renderLogDialog({ dealId: 7 });
      await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Sent the quote');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(sentRequest(fetch, 'POST').body).toMatchObject({ deal_id: 7 });
      expect(sentRequest(fetch, 'POST').body).not.toHaveProperty('contact_id');
    });

    it('logs a call when the type is changed from Note', async () => {
      const user = userEvent.setup();
      const fetch = stubFetch(() => json(SAVED, 201));
      const onClose = renderLogDialog();
      await user.click(screen.getByRole('combobox', { name: 'Type' }));
      await user.click(await screen.findByRole('option', { name: 'Call' }));
      await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Rang about the renewal');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(sentRequest(fetch, 'POST').body).toMatchObject({ kind: 'call' });
    });

    it('sends the time and follow-up date that were entered', async () => {
      const user = userEvent.setup();
      const fetch = stubFetch(() => json(SAVED, 201));
      const onClose = renderLogDialog();
      fireEvent.change(screen.getByLabelText('When'), { target: { value: '2026-12-15T14:00' } });
      fireEvent.change(screen.getByLabelText('Follow-up date'), { target: { value: '2026-12-22' } });
      await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Sent the quote');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(sentRequest(fetch, 'POST').body).toMatchObject({
        occurred_at: '2026-12-15T14:00',
        follow_up_date: '2026-12-22',
      });
    });

    it('asks for a valid date and time when the When field is cleared', async () => {
      const user = userEvent.setup();
      const fetch = stubFetch(() => json(SAVED, 201));
      renderLogDialog();
      fireEvent.change(screen.getByLabelText('When'), { target: { value: '' } });
      await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Sent the quote');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      expect(await screen.findByText('Enter a valid date and time.')).toBeInTheDocument();
      expect(fetch).not.toHaveBeenCalled();
    });

    it('shows a server message beside the field it is about, and stays open', async () => {
      const user = userEvent.setup();
      stubFetch(() => json({ detail: [{ loc: ['body', 'description'], msg: 'Description is too long.' }] }, 422));
      const onClose = renderLogDialog();
      await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Sent the quote');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      expect(await screen.findByText('Description is too long.')).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('shows a message at the top when the save fails for another reason', async () => {
      const user = userEvent.setup();
      stubFetch(() => json({ detail: 'The database is locked.' }, 500));
      renderLogDialog();
      await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Sent the quote');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('The database is locked.');
    });

    it('says Accountable is not running when the backend cannot be reached', async () => {
      const user = userEvent.setup();
      stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
      renderLogDialog();
      await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Sent the quote');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Accountable isn't running. Start it with npm run dev, then try again.",
      );
    });

    it('disables the save button while the activity is being saved', async () => {
      const user = userEvent.setup();
      stubFetch(() => new Promise<Response>(() => {}));
      renderLogDialog();
      await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Sent the quote');
      await user.click(screen.getByRole('button', { name: 'Log activity' }));
      await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Log activity' })).toBeDisabled());
    });

    it('closes without saving when Cancel is pressed', async () => {
      const user = userEvent.setup();
      const fetch = stubFetch(() => json(SAVED, 201));
      const onClose = renderLogDialog();
      await user.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(onClose).toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    });

    it('closes when Escape is pressed', async () => {
      const user = userEvent.setup();
      const onClose = renderLogDialog();
      await user.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('editing an activity', () => {
    it("opens as Edit activity, with the entry's values", () => {
      renderEditDialog(CALL);
      expect(screen.getByRole('dialog', { name: 'Edit activity' })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Call');
      expect(screen.getByLabelText('When')).toHaveValue('2026-12-16T10:30');
      expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue('Called about the renewal');
      expect(screen.getByLabelText('Follow-up date')).toHaveValue('2026-12-20');
      expect(screen.getByRole('checkbox', { name: 'Done' })).not.toBeChecked();
      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    });

    it('saves the entry with Done ticked', async () => {
      const user = userEvent.setup();
      const fetch = stubFetch(() => json({ ...CALL, done: true }));
      const onClose = renderEditDialog(CALL);
      await user.click(screen.getByRole('checkbox', { name: 'Done' }));
      await user.click(screen.getByRole('button', { name: 'Save' }));
      await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(sentRequest(fetch, 'PATCH')).toEqual({
        url: '/api/activities/3',
        body: { kind: 'call', description: 'Called about the renewal', follow_up_date: '2026-12-20', done: true },
      });
    });
  });
});
