import type { QueryKey } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../../api/queries';
import type { Dashboard } from '../../api/types';
import { ACME, DASHBOARD, MAYA, ORDER, STAGES } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { DashboardPage } from './DashboardPage';

const SEED: [QueryKey, unknown][] = [
  [keys.dashboard, DASHBOARD],
  [keys.stages, STAGES],
  [keys.organizations, [ACME]],
  [keys.contacts, [MAYA]],
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('dashboard loading and failure', () => {
  it('shows nothing while the dashboard is loading', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    const { container } = renderWithData(<DashboardPage />);
    expect(container).toBeEmptyDOMElement();
  });

  it("says Accountable isn't running, in place of the figures, when nothing answers", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    renderWithData(<DashboardPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Accountable isn't running. Start it with npm run dev, then try again.",
    );
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Open pipeline' })).toBeNull();
  });
});

describe('adding a deal from the dashboard', () => {
  it('opens the add dialog with the New stage chosen, and closes it with Cancel', async () => {
    const user = userEvent.setup();
    renderWithData(<DashboardPage />, SEED);
    await user.click(screen.getByRole('button', { name: 'Add deal' }));

    const dialog = await screen.findByRole('dialog', { name: 'Add deal' });
    expect(within(dialog).getByRole('combobox', { name: 'Stage' })).toHaveTextContent('New');

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('refreshes the figures once a new deal is saved', async () => {
    const user = userEvent.setup();
    const UPDATED: Dashboard = { ...DASHBOARD, open_pipeline: { count: 12, value: 393000 } };
    let saved = false;
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        saved = true;
        return json(ORDER, 201);
      }
      if (url.endsWith('/dashboard')) return json(saved ? UPDATED : DASHBOARD);
      if (url.endsWith('/organizations')) return json([ACME]);
      if (url.endsWith('/contacts')) return json([MAYA]);
      if (url.endsWith('/stages')) return json(STAGES);
      return json([]);
    });
    vi.stubGlobal('fetch', fetch);

    renderWithData(<DashboardPage />, SEED);
    expect(screen.getByText('Open pipeline · 11 deals')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Quick deal');
    await user.click(within(dialog).getByRole('combobox', { name: 'Organization' }));
    await user.click(await screen.findByRole('option', { name: ACME.name }));
    await user.click(within(dialog).getByRole('combobox', { name: 'Main contact' }));
    await user.click(await screen.findByRole('option', { name: MAYA.name }));
    await user.click(within(dialog).getByRole('button', { name: 'Add deal' }));

    expect(await screen.findByText('Open pipeline · 12 deals')).toBeInTheDocument();
    expect(screen.getByText('$393,000')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
