import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { setBackendDown } from '../../api/backendStatus';
import type { ContactDetail, Organization } from '../../api/types';
import { ME, ORDER, STAGES, entry } from '../../test/fixtures';
import { renderAt } from '../../test/renderAt';

type FetchMock = Mock<(url: string, init?: RequestInit) => Promise<Response>>;

// What the stubbed server answers for one request, keyed as 'GET /contacts/1' or 'PATCH /contacts/1'.
interface Reply {
  status: number;
  body?: unknown;
}

const ok = (body?: unknown): Reply => ({ status: 200, body });
const refused = (status: number, detail: string): Reply => ({ status, body: { detail } });

// Requests that have no reply get a 404 that names them, so a missing stub shows up in the failure.
function stubApi(replies: Record<string, Reply>): FetchMock {
  const fetch: FetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace(/^\/api/, '')}`;
    const reply = replies[key] ?? refused(404, `No stub for ${key}`);
    const body = reply.body === undefined ? null : JSON.stringify(reply.body);
    return new Response(body, { status: reply.status, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

// The requests sent with one method, each with its path and its parsed JSON body.
function sentRequests(fetch: FetchMock, method: string) {
  return fetch.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([url, init]) => ({ url, body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) }));
}

const ACME: Organization = {
  id: 1,
  added_by: null,
  name: 'Acme Corp',
  website: null,
  industry: null,
  notes: null,
  contact_count: 1,
  deal_count: 1,
};

const MAYA: ContactDetail = {
  id: 1,
  added_by: null,
  name: 'Maya Chen',
  email: 'maya@acme.example',
  phone: '555-0101',
  job_title: 'Operations lead',
  status: 'lead',
  organization: { id: 1, name: 'Acme Corp' },
  deal_count: 1,
  activity_count: 1,
  deals: [ORDER],
  timeline: [entry({ id: 31, description: 'Called about the renewal' })],
};

// Opens the contact page at /contacts/1, with the stubbed server answering the page's requests.
function renderContact(reply: Reply = ok(MAYA), extra: Record<string, Reply> = {}) {
  const replies: Record<string, Reply> = {
    'GET /stages': ok(STAGES),
    'GET /me': ok(ME),
    'GET /organizations': ok([ACME]),
    'GET /contacts/1': reply,
    ...extra,
  };
  const fetch = stubApi(replies);
  renderAt('/contacts/1');
  return { fetch, replies };
}

afterEach(() => {
  vi.unstubAllGlobals();
  setBackendDown(false);
});

describe('ContactPage details', () => {
  it("shows the contact's name, status, phone, job title and organization", async () => {
    renderContact();
    expect(await screen.findByRole('heading', { level: 1, name: 'Maya Chen' })).toBeInTheDocument();
    expect(screen.getByText('Lead')).toBeInTheDocument();
    expect(screen.getByText('555-0101')).toBeInTheDocument();
    expect(screen.getByText('Operations lead')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Acme Corp' })).toHaveAttribute('href', '/organizations/1');
  });

  it('links the email address with a mailto link', async () => {
    renderContact();
    expect(await screen.findByRole('link', { name: 'maya@acme.example' })).toHaveAttribute(
      'href',
      'mailto:maya@acme.example',
    );
  });

  it('shows Not set for each detail the contact leaves blank', async () => {
    renderContact(ok({ ...MAYA, email: null, phone: null, job_title: null, organization: null }));
    expect(await screen.findAllByText('Not set')).toHaveLength(4);
  });

  it('shows no details until the contact has loaded', async () => {
    renderContact();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });
});

describe('ContactPage deals and timeline', () => {
  it('lists the deals where this contact is the main contact', async () => {
    renderContact();
    expect(await screen.findByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/7');
    expect(screen.getByText('Proposal')).toBeInTheDocument();
    expect(screen.getByText('$12,500')).toBeInTheDocument();
    expect(screen.getByText('Dec 30, 2026')).toBeInTheDocument();
  });

  it('says so when the contact is the main contact of no deals', async () => {
    renderContact(ok({ ...MAYA, deals: [] }));
    expect(await screen.findByText('No deals where this contact is the main contact.')).toBeInTheDocument();
  });

  it('shows the timeline with its entries and a Log activity button', async () => {
    renderContact();
    expect(await screen.findByText('Called about the renewal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log activity' })).toBeInTheDocument();
  });
});

describe('ContactPage edit', () => {
  it('edits the contact from its current values and saves the change', async () => {
    const user = userEvent.setup();
    const { fetch } = renderContact(ok(MAYA), {
      'PATCH /contacts/1': ok({ ...MAYA, job_title: 'Head of operations' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit contact' });
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('Maya Chen');
    await user.clear(within(dialog).getByRole('textbox', { name: 'Job title' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Job title' }), 'Head of operations');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'PATCH')).toEqual([
      {
        url: '/api/contacts/1',
        body: {
          name: 'Maya Chen',
          email: 'maya@acme.example',
          phone: '555-0101',
          job_title: 'Head of operations',
          organization_id: 1,
          status: 'lead',
        },
      },
    ]);
  });
});

describe('ContactPage errors', () => {
  it('says the contact was not found when the server has no record of it', async () => {
    renderContact(refused(404, 'Contact 1 does not exist.'));
    expect(await screen.findByText('Contact not found.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Contact' })).toBeInTheDocument();
  });

  it('shows the server message when the contact cannot be loaded for another reason', async () => {
    renderContact(refused(500, 'The database is locked.'));
    expect(await screen.findByText('The database is locked.')).toBeInTheDocument();
  });
});

describe('ContactPage, who added the contact', () => {
  it('shows Added by with the name in the details', async () => {
    renderContact(ok({ ...MAYA, added_by: 'Jane Smith' }));
    expect(await screen.findByText('Added by Jane Smith')).toBeInTheDocument();
  });
});
