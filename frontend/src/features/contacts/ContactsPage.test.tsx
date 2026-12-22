import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { setBackendDown } from '../../api/backendStatus';
import { keys } from '../../api/queries';
import type { Contact, ContactDetail, Organization } from '../../api/types';
import { ME, STAGES } from '../../test/fixtures';
import { renderAt } from '../../test/renderAt';
import { renderWithData } from '../../test/renderWithData';
import { ContactsPage } from './ContactsPage';

type FetchMock = Mock<(url: string, init?: RequestInit) => Promise<Response>>;

// What the stubbed server answers for one request, keyed as 'GET /contacts' or 'DELETE /contacts/2'.
interface Reply {
  status: number;
  body?: unknown;
}

const ok = (body?: unknown): Reply => ({ status: 200, body });
const refused = (status: number, detail: string): Reply => ({ status, body: { detail } });
const NO_CONTENT: Reply = { status: 204 };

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

// The text of each body row, cell by cell. The last cell holds the row's buttons, so it reads as empty.
function rowTexts(): string[][] {
  return within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent ?? ''),
    );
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
const PRIYA: Contact = {
  id: 2,
  added_by: null,
  name: 'Priya Shah',
  email: 'priya@northwind.example',
  phone: null,
  job_title: null,
  status: 'qualified',
  organization: { id: 2, name: 'Northwind' },
  deal_count: 0,
  activity_count: 2,
};
const JON: Contact = {
  id: 3,
  added_by: null,
  name: 'Jon Ruiz',
  email: null,
  phone: null,
  job_title: null,
  status: 'customer',
  organization: null,
  deal_count: 1,
  activity_count: 0,
};
const CONTACTS = [MAYA, PRIYA, JON];

const ORGANIZATIONS: Organization[] = [
  {
    id: 1,
    added_by: null,
    name: 'Acme Corp',
    website: null,
    industry: null,
    notes: null,
    contact_count: 1,
    deal_count: 1,
  },
  {
    id: 2,
    added_by: null,
    name: 'Northwind',
    website: null,
    industry: null,
    notes: null,
    contact_count: 1,
    deal_count: 0,
  },
];

const NEW_CONTACT: Contact = {
  id: 4,
  added_by: null,
  name: 'Ava Patel',
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
  organization: null,
  deal_count: 0,
  activity_count: 0,
};

function renderList(contacts: Contact[] = CONTACTS) {
  return renderWithData(<ContactsPage />, [
    [keys.contacts, contacts],
    [keys.organizations, ORGANIZATIONS],
  ]);
}

afterEach(() => {
  vi.unstubAllGlobals();
  setBackendDown(false);
});

describe('ContactsPage table', () => {
  it('lists each contact with its email, organization, job title and status', () => {
    renderList();
    expect(rowTexts()).toEqual([
      ['Maya Chen', 'maya@acme.example', 'Acme Corp', 'Operations lead', 'Lead', ''],
      ['Priya Shah', 'priya@northwind.example', 'Northwind', '', 'Qualified', ''],
      ['Jon Ruiz', '', '', '', 'Customer', ''],
    ]);
  });

  it('shows the number of contacts in each status on the filter buttons', () => {
    renderList();
    const filter = screen.getByRole('group', { name: 'Filter by status' });
    expect(
      within(filter)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['All 3', 'Lead 1', 'Qualified 1', 'Customer 1']);
  });

  it('shows only the contacts with the status chosen in the filter', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Qualified 1' }));
    expect(rowTexts().map((row) => row[0])).toEqual(['Priya Shah']);
    expect(screen.getByRole('button', { name: 'Qualified 1' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('says there are no customers yet when the Customer filter is empty', async () => {
    const user = userEvent.setup();
    renderList([MAYA, PRIYA]);
    await user.click(screen.getByRole('button', { name: 'Customer 0' }));
    expect(screen.getByText('No customers yet.')).toBeInTheDocument();
  });

  it('says there are no contacts yet when the list is empty', () => {
    renderList([]);
    expect(screen.getByText('No contacts yet. Add one to start.')).toBeInTheDocument();
  });

  it('searches contact names and the names of their organizations', async () => {
    const user = userEvent.setup();
    renderList();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'northwind');
    expect(rowTexts().map((row) => row[0])).toEqual(['Priya Shah']);
  });

  it('applies the search within the status chosen in the filter', async () => {
    const user = userEvent.setup();
    renderList();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'acme');
    await user.click(screen.getByRole('button', { name: 'Customer 1' }));
    expect(screen.getByText('No contacts match "acme".')).toBeInTheDocument();
  });
});

describe('ContactsPage add and edit', () => {
  it('opens the add form from the Add contact button and closes it on Cancel', async () => {
    const user = userEvent.setup();
    const fetch = stubApi({});
    renderList();
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'POST')).toEqual([]);
  });

  it('saves a new contact as a lead and lists it', async () => {
    const user = userEvent.setup();
    const replies: Record<string, Reply> = { 'POST /contacts': ok(NEW_CONTACT), 'GET /contacts': ok(CONTACTS) };
    const fetch = stubApi(replies);
    renderList();
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    const dialog = screen.getByRole('dialog', { name: 'Add contact' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Ava Patel');
    replies['GET /contacts'] = ok([...CONTACTS, NEW_CONTACT]);
    await user.click(within(dialog).getByRole('button', { name: 'Add contact' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'POST')).toEqual([
      {
        url: '/api/contacts',
        body: { name: 'Ava Patel', email: '', phone: '', job_title: '', organization_id: null, status: 'lead' },
      },
    ]);
    expect(await screen.findByRole('cell', { name: 'Ava Patel' })).toBeInTheDocument();
  });

  it('edits a contact, starting from its current values, and saves it', async () => {
    const user = userEvent.setup();
    const fetch = stubApi({ 'PATCH /contacts/1': ok(MAYA), 'GET /contacts': ok(CONTACTS) });
    renderList();
    await user.click(screen.getByRole('button', { name: 'Edit Maya Chen' }));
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
          phone: '',
          job_title: 'Head of operations',
          organization_id: 1,
          status: 'lead',
        },
      },
    ]);
  });
});

describe('ContactsPage delete', () => {
  it('says what happens to the deals of a contact, then deletes it after confirming', async () => {
    const user = userEvent.setup();
    const replies: Record<string, Reply> = { 'DELETE /contacts/1': NO_CONTENT, 'GET /contacts': ok([PRIYA, JON]) };
    const fetch = stubApi(replies);
    renderList();
    await user.click(screen.getByRole('button', { name: 'Delete Maya Chen' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Maya Chen?' });
    expect(
      within(dialog).getByText("The 1 deal stays, but it loses its main contact. This can't be undone."),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'DELETE')).toEqual([{ url: '/api/contacts/1', body: undefined }]);
    expect(rowTexts().map((row) => row[0])).toEqual(['Priya Shah', 'Jon Ruiz']);
  });

  it('says how many activities of a contact are deleted with it', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Delete Priya Shah' }));
    expect(
      within(screen.getByRole('dialog')).getByText(
        "The 2 activities on this contact are deleted too. This can't be undone.",
      ),
    ).toBeInTheDocument();
  });

  it('keeps the contact when the delete is cancelled', async () => {
    const user = userEvent.setup();
    const fetch = stubApi({});
    renderList();
    await user.click(screen.getByRole('button', { name: 'Delete Jon Ruiz' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'DELETE')).toEqual([]);
    expect(rowTexts()).toHaveLength(3);
  });

  it('shows the reason when the server refuses the delete, and keeps the confirmation open', async () => {
    const user = userEvent.setup();
    stubApi({ 'DELETE /contacts/3': refused(500, 'The database is locked.') });
    renderList();
    await user.click(screen.getByRole('button', { name: 'Delete Jon Ruiz' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Jon Ruiz?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The database is locked.');
  });
});

describe('ContactsPage navigation', () => {
  it('opens the contact page when its row is clicked', async () => {
    const user = userEvent.setup();
    const detail: ContactDetail = { ...MAYA, deals: [], timeline: [] };
    stubApi({
      'GET /stages': ok(STAGES),
      'GET /me': ok(ME),
      'GET /contacts': ok(CONTACTS),
      'GET /organizations': ok(ORGANIZATIONS),
      'GET /contacts/1': ok(detail),
    });
    renderAt('/contacts');
    await user.click(await screen.findByRole('cell', { name: 'Operations lead' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Maya Chen' })).toBeInTheDocument();
  });
});
