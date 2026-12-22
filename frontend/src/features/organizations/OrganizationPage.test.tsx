import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { setBackendDown } from '../../api/backendStatus';
import type { Contact, OrganizationDetail } from '../../api/types';
import { ME, ORDER, STAGES } from '../../test/fixtures';
import { renderAt } from '../../test/renderAt';

type FetchMock = Mock<(url: string, init?: RequestInit) => Promise<Response>>;

// What the stubbed server answers for one request, keyed as 'GET /organizations/1' or 'PATCH /organizations/1'.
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

const MAYA: Contact = {
  id: 1,
  added_by: null,
  name: 'Maya Chen',
  email: 'maya@acme.example',
  phone: null,
  job_title: 'Operations lead',
  status: 'lead',
  organization: { id: 1, name: 'Acme Corp' },
  deal_count: 1,
  activity_count: 0,
};

const DETAIL: OrganizationDetail = {
  id: 1,
  added_by: null,
  name: 'Acme Corp',
  website: 'acme.example',
  industry: 'Software',
  notes: 'Renewal in December.',
  contact_count: 1,
  deal_count: 1,
  contacts: [MAYA],
  deals: [ORDER],
};

// Opens the organization page at /organizations/1, with the stubbed server answering the page's requests.
function renderOrganization(reply: Reply = ok(DETAIL), extra: Record<string, Reply> = {}) {
  const replies: Record<string, Reply> = {
    'GET /stages': ok(STAGES),
    'GET /me': ok(ME),
    'GET /organizations/1': reply,
    ...extra,
  };
  const fetch = stubApi(replies);
  renderAt('/organizations/1');
  return { fetch, replies };
}

afterEach(() => {
  vi.unstubAllGlobals();
  setBackendDown(false);
});

describe('OrganizationPage details', () => {
  it("shows the organization's name, website, industry and notes", async () => {
    renderOrganization();
    expect(await screen.findByRole('heading', { level: 1, name: 'Acme Corp' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'acme.example' })).toHaveAttribute('href', 'https://acme.example');
    expect(screen.getByText('Software')).toBeInTheDocument();
    expect(screen.getByText('Renewal in December.')).toBeInTheDocument();
  });

  it('shows Not set for each detail the organization leaves blank', async () => {
    renderOrganization(ok({ ...DETAIL, website: null, industry: null, notes: null }));
    expect(await screen.findAllByText('Not set')).toHaveLength(3);
  });

  it('shows no details until the organization has loaded', async () => {
    renderOrganization();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });
});

describe('OrganizationPage contacts and deals', () => {
  it('lists the contacts, each linked to its own page', async () => {
    renderOrganization();
    expect(await screen.findByRole('link', { name: 'Maya Chen' })).toHaveAttribute('href', '/contacts/1');
    expect(screen.getByText('Operations lead')).toBeInTheDocument();
    expect(screen.getByText('Lead')).toBeInTheDocument();
  });

  it('leaves the job title blank for a contact that has none', async () => {
    const jon: Contact = { ...MAYA, id: 2, name: 'Jon Ruiz', job_title: null, status: 'customer' };
    renderOrganization(ok({ ...DETAIL, contacts: [jon] }));
    const row = await screen.findByRole('row', { name: /Jon Ruiz/ });
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Jon Ruiz', '', 'Customer']);
  });

  it('says there are no contacts yet when none are linked', async () => {
    renderOrganization(ok({ ...DETAIL, contacts: [] }));
    expect(await screen.findByText('No contacts yet.')).toBeInTheDocument();
  });

  it('lists the deals with their stage, value, probability and close date', async () => {
    renderOrganization();
    expect(await screen.findByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/7');
    expect(screen.getByText('Proposal')).toBeInTheDocument();
    expect(screen.getByText('$12,500')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Dec 30, 2026')).toBeInTheDocument();
  });

  it('says there are no deals yet when none are linked', async () => {
    renderOrganization(ok({ ...DETAIL, deals: [] }));
    expect(await screen.findByText('No deals yet.')).toBeInTheDocument();
  });
});

describe('OrganizationPage edit', () => {
  it('opens the edit form with the current values of the organization', async () => {
    const user = userEvent.setup();
    renderOrganization();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit organization' });
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('Acme Corp');
    expect(within(dialog).getByRole('textbox', { name: 'Industry' })).toHaveValue('Software');
    expect(within(dialog).getByRole('textbox', { name: 'Notes' })).toHaveValue('Renewal in December.');
  });

  it('saves the edit and closes the form', async () => {
    const user = userEvent.setup();
    const { fetch } = renderOrganization(ok(DETAIL), {
      'PATCH /organizations/1': ok({ ...DETAIL, industry: 'Logistics' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit organization' });
    await user.clear(within(dialog).getByRole('textbox', { name: 'Industry' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Industry' }), 'Logistics');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'PATCH')).toEqual([
      {
        url: '/api/organizations/1',
        body: { name: 'Acme Corp', website: 'acme.example', industry: 'Logistics', notes: 'Renewal in December.' },
      },
    ]);
  });
});

describe('OrganizationPage errors', () => {
  it('says the organization was not found when the server has no record of it', async () => {
    renderOrganization(refused(404, 'Organization 1 does not exist.'));
    expect(await screen.findByText('Organization not found.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Organization' })).toBeInTheDocument();
  });

  it('shows the server message when the organization cannot be loaded for another reason', async () => {
    renderOrganization(refused(500, 'The database is locked.'));
    expect(await screen.findByText('The database is locked.')).toBeInTheDocument();
  });
});

describe('OrganizationPage, who added the organization', () => {
  it('shows Added by with the name in the details', async () => {
    renderOrganization(ok({ ...DETAIL, added_by: 'Jane Smith' }));
    expect(await screen.findByText('Added by Jane Smith')).toBeInTheDocument();
  });
});
