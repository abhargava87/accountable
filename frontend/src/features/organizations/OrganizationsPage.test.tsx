import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { setBackendDown } from '../../api/backendStatus';
import { keys } from '../../api/queries';
import type { Organization } from '../../api/types';
import { ME, STAGES } from '../../test/fixtures';
import { renderAt } from '../../test/renderAt';
import { renderWithData } from '../../test/renderWithData';
import { OrganizationsPage } from './OrganizationsPage';

type FetchMock = Mock<(url: string, init?: RequestInit) => Promise<Response>>;

// What the stubbed server answers for one request, keyed as 'GET /organizations' or 'PATCH /organizations/1'.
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

const ACME: Organization = {
  id: 1,
  added_by: null,
  name: 'Acme Corp',
  website: 'acme.example',
  industry: 'Software',
  notes: null,
  contact_count: 2,
  deal_count: 1,
};
const NORTHWIND: Organization = {
  id: 2,
  added_by: null,
  name: 'Northwind',
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
};
const GLOBEX: Organization = {
  id: 3,
  added_by: null,
  name: 'Globex',
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
};
const ORGANIZATIONS = [ACME, NORTHWIND];

function renderList(organizations: Organization[] = ORGANIZATIONS) {
  return renderWithData(<OrganizationsPage />, [[keys.organizations, organizations]]);
}

afterEach(() => {
  vi.unstubAllGlobals();
  setBackendDown(false);
});

describe('OrganizationsPage table', () => {
  it('lists each organization with its industry, website and counts', () => {
    renderList();
    expect(rowTexts()).toEqual([
      ['Acme Corp', 'Software', 'acme.example', '2', '1', ''],
      ['Northwind', '', '', '0', '0', ''],
    ]);
  });

  it('says there are no organizations yet when the list is empty', () => {
    renderList([]);
    expect(screen.getByText('No organizations yet. Add one to start.')).toBeInTheDocument();
  });

  it('filters the rows as you type a name, ignoring case', async () => {
    const user = userEvent.setup();
    renderList();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'NORTH');
    expect(rowTexts()).toEqual([['Northwind', '', '', '0', '0', '']]);
  });

  it('says which search matched no organization', async () => {
    const user = userEvent.setup();
    renderList();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'zzz');
    expect(screen.getByText('No organizations match "zzz".')).toBeInTheDocument();
  });

  it('sorts by website when its heading is clicked, with the organizations that have none first', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Website' }));
    expect(rowTexts().map((row) => row[0])).toEqual(['Northwind', 'Acme Corp']);
    expect(screen.getByRole('columnheader', { name: 'Website' })).toHaveAttribute('aria-sort', 'ascending');
  });
});

describe('OrganizationsPage add and edit', () => {
  it('opens the add form from the Add organization button', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Add organization' }));
    expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeInTheDocument();
  });

  it('closes the add form on Cancel without saving', async () => {
    const user = userEvent.setup();
    const fetch = stubApi({});
    renderList();
    await user.click(screen.getByRole('button', { name: 'Add organization' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'POST')).toEqual([]);
  });

  it('saves a new organization and lists it', async () => {
    const user = userEvent.setup();
    const replies: Record<string, Reply> = {
      'POST /organizations': ok(GLOBEX),
      'GET /organizations': ok(ORGANIZATIONS),
    };
    const fetch = stubApi(replies);
    renderList();
    await user.click(screen.getByRole('button', { name: 'Add organization' }));
    const dialog = screen.getByRole('dialog', { name: 'Add organization' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Globex');
    replies['GET /organizations'] = ok([...ORGANIZATIONS, GLOBEX]);
    await user.click(within(dialog).getByRole('button', { name: 'Add organization' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'POST')).toEqual([
      { url: '/api/organizations', body: { name: 'Globex', website: '', industry: '', notes: '' } },
    ]);
    expect(await screen.findByRole('cell', { name: 'Globex' })).toBeInTheDocument();
  });

  it('opens the edit form with the current values of the organization', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Edit Acme Corp' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit organization' });
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('Acme Corp');
    expect(within(dialog).getByRole('textbox', { name: 'Website' })).toHaveValue('acme.example');
    expect(within(dialog).getByRole('textbox', { name: 'Industry' })).toHaveValue('Software');
  });

  it('saves an edited organization and closes the form', async () => {
    const user = userEvent.setup();
    const replies: Record<string, Reply> = {
      'PATCH /organizations/1': ok({ ...ACME, industry: 'Logistics' }),
      'GET /organizations': ok(ORGANIZATIONS),
    };
    const fetch = stubApi(replies);
    renderList();
    await user.click(screen.getByRole('button', { name: 'Edit Acme Corp' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit organization' });
    await user.clear(within(dialog).getByRole('textbox', { name: 'Industry' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Industry' }), 'Logistics');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'PATCH')).toEqual([
      {
        url: '/api/organizations/1',
        body: { name: 'Acme Corp', website: 'acme.example', industry: 'Logistics', notes: '' },
      },
    ]);
  });
});

describe('OrganizationsPage delete', () => {
  it('deletes an organization after confirming, and says what stays behind', async () => {
    const user = userEvent.setup();
    const replies: Record<string, Reply> = {
      'DELETE /organizations/1': NO_CONTENT,
      'GET /organizations': ok([NORTHWIND]),
    };
    const fetch = stubApi(replies);
    renderList();
    await user.click(screen.getByRole('button', { name: 'Delete Acme Corp' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Acme Corp?' });
    expect(
      within(dialog).getByText(
        "Its 2 contacts and 1 deal stay, but they lose their organization. This can't be undone.",
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'DELETE')).toEqual([{ url: '/api/organizations/1', body: undefined }]);
    expect(rowTexts()).toEqual([['Northwind', '', '', '0', '0', '']]);
  });

  it('keeps the organization when the delete is cancelled', async () => {
    const user = userEvent.setup();
    const fetch = stubApi({});
    renderList();
    await user.click(screen.getByRole('button', { name: 'Delete Northwind' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'DELETE')).toEqual([]);
    expect(rowTexts()).toHaveLength(2);
  });

  it('closes the delete confirmation on Escape without deleting', async () => {
    const user = userEvent.setup();
    const fetch = stubApi({});
    renderList();
    await user.click(screen.getByRole('button', { name: 'Delete Northwind' }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentRequests(fetch, 'DELETE')).toEqual([]);
  });

  it('shows the reason when the server refuses the delete, and keeps the confirmation open', async () => {
    const user = userEvent.setup();
    stubApi({ 'DELETE /organizations/1': refused(409, 'Acme Corp is still in use.') });
    renderList();
    await user.click(screen.getByRole('button', { name: 'Delete Acme Corp' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Acme Corp?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Acme Corp is still in use.');
    expect(screen.getByRole('dialog', { name: 'Delete Acme Corp?' })).toBeInTheDocument();
  });
});

describe('OrganizationsPage navigation', () => {
  it('opens the organization page when its row is clicked', async () => {
    const user = userEvent.setup();
    stubApi({
      'GET /stages': ok(STAGES),
      'GET /me': ok(ME),
      'GET /organizations': ok(ORGANIZATIONS),
      'GET /organizations/1': ok({ ...ACME, contacts: [], deals: [] }),
    });
    renderAt('/organizations');
    await user.click(await screen.findByRole('cell', { name: 'Software' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Acme Corp' })).toBeInTheDocument();
  });
});
