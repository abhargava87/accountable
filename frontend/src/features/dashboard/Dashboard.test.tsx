import userEvent from '@testing-library/user-event';
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../../api/queries';
import type { Dashboard } from '../../api/types';
import { DASHBOARD, FOLLOW_UPS } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { DashboardPage } from './DashboardPage';

function renderDashboard(data: Dashboard = DASHBOARD) {
  return renderWithData(<DashboardPage />, [[keys.dashboard, data]]);
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('dashboard headline figures', () => {
  it('shows the open pipeline and expected revenue in the hero, with each open stage in the legend', () => {
    renderDashboard();
    const hero = screen.getByRole('region', { name: 'Open pipeline' });
    expect(within(hero).getByText('Open pipeline · 11 deals')).toBeInTheDocument();
    expect(within(hero).getByText('$381,000')).toBeInTheDocument();
    expect(within(hero).getByText('Expected revenue')).toBeInTheDocument();
    expect(within(hero).getByText('$175,400')).toBeInTheDocument();

    const legend = within(hero).getAllByRole('listitem');
    expect(legend).toHaveLength(4);
    expect(legend[0]).toHaveTextContent('New $51,500');
    expect(legend[1]).toHaveTextContent('Qualified $91,000');
    expect(legend[3]).toHaveTextContent('Negotiation $113,000');
  });

  it('shows the won tile with its total, count and this month so far', () => {
    renderDashboard();
    const tile = screen.getByRole('region', { name: 'Won, last 12 months' });
    expect(within(tile).getByText('$424,000')).toBeInTheDocument();
    expect(tile).toHaveTextContent('12 deals won · Dec so far $28,000');
  });

  it('shows the follow-ups count with a Raspberry pill for the overdue ones', () => {
    renderDashboard();
    const tile = screen.getByRole('region', { name: 'Follow-ups due' });
    expect(within(tile).getByText('6')).toBeInTheDocument();
    expect(within(tile).getByText('2 overdue')).toBeInTheDocument();
    expect(within(tile).getByText('4 in the next 7 days')).toBeInTheDocument();
  });

  it('shows no overdue pill when no follow-up is overdue', () => {
    const onTrack: Dashboard = {
      ...DASHBOARD,
      follow_ups: { count: 6, overdue_count: 0, items: FOLLOW_UPS.map((item) => ({ ...item, overdue: false })) },
    };
    renderDashboard(onTrack);
    const tile = screen.getByRole('region', { name: 'Follow-ups due' });
    expect(within(tile).queryByText(/overdue/)).toBeNull();
    expect(within(tile).getByText('6 in the next 7 days')).toBeInTheDocument();
  });

  it('shows the date beside the add button', () => {
    renderDashboard();
    expect(screen.getByText('Wednesday, Dec 16, 2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add deal' })).toBeInTheDocument();
  });
});

describe('dashboard charts', () => {
  it('draws the revenue line and the deals bars, each with a labelled chart', () => {
    renderDashboard();
    expect(screen.getByRole('img', { name: 'Line chart of revenue won by month' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Bar chart of deals won by month' })).toBeInTheDocument();
  });

  it('turns each chart into a table of the same figures, and back again', async () => {
    const user = userEvent.setup();
    renderDashboard();
    const revenue = screen.getByRole('region', { name: 'Revenue won' });
    await user.click(within(revenue).getByRole('button', { name: 'Show as table' }));

    const table = within(revenue).getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(13);
    expect(within(table).getByRole('row', { name: /Mar/ })).toHaveTextContent('$66,000');
    expect(within(table).getByRole('row', { name: /Mar/ })).toHaveTextContent('2');
    expect(within(table).getByRole('row', { name: /Feb/ })).toHaveTextContent('$0');

    await user.click(within(revenue).getByRole('button', { name: 'Show as chart' }));
    expect(within(revenue).queryByRole('table')).toBeNull();
    expect(within(revenue).getByRole('img', { name: 'Line chart of revenue won by month' })).toBeInTheDocument();
  });

  it('gives the deals chart its own table toggle', async () => {
    const user = userEvent.setup();
    renderDashboard();
    const deals = screen.getByRole('region', { name: 'Deals won' });
    await user.click(within(deals).getByRole('button', { name: 'Show as table' }));
    expect(within(deals).getByRole('table')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Revenue won' })).queryByRole('table')).toBeNull();
  });
});

describe('dashboard funnel, follow-ups and recent activity', () => {
  it('shows the funnel as five columns with value, count and share', () => {
    renderDashboard();
    const funnel = screen.getByRole('region', { name: 'Sales funnel' });
    const steps = within(funnel).getAllByRole('listitem');
    expect(steps).toHaveLength(5);
    expect(steps[0]).toHaveTextContent('$805k');
    expect(steps[0]).toHaveTextContent('23');
    expect(steps[0]).toHaveTextContent('New100%');
    expect(steps[4]).toHaveTextContent('$424k');
    expect(steps[4]).toHaveTextContent('Won53%');
  });

  it('lists the follow-ups in the order given, with overdue ones marked and the rest dated', () => {
    renderDashboard();
    const panel = screen.getByRole('region', { name: 'Follow-ups' });
    const rows = within(panel).getAllByRole('listitem');
    expect(rows).toHaveLength(6);
    expect(rows[0]).toHaveTextContent('Send the revised quote');
    expect(rows[0]).toHaveTextContent('Ferro line monitoring · Dec 14');
    expect(within(rows[0]).getByText('Overdue')).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent('Dec 17');
    expect(within(rows[2]).queryByText('Overdue')).toBeNull();
  });

  it('marks a follow-up done with its checkbox, and drops it from the list after the refresh', async () => {
    const user = userEvent.setup();
    const remaining: Dashboard = {
      ...DASHBOARD,
      follow_ups: { count: 5, overdue_count: 1, items: FOLLOW_UPS.slice(1) },
    };
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') return jsonResponse({});
      return jsonResponse(remaining);
    });
    vi.stubGlobal('fetch', fetch);

    renderDashboard();
    const panel = screen.getByRole('region', { name: 'Follow-ups' });
    await user.click(within(panel).getByRole('checkbox', { name: 'Done: Send the revised quote' }));

    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(patch?.[0]).toContain('/api/activities/11');
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ done: true });
    await waitFor(() => expect(within(panel).queryByText('Send the revised quote')).toBeNull());
    expect(within(panel).getAllByRole('listitem')).toHaveLength(5);
  });

  it('says so beside a follow-up whose Done tick did not save, and keeps it in the list', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') {
        return new Response(JSON.stringify({ detail: 'The database is locked.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return jsonResponse(DASHBOARD);
    });
    vi.stubGlobal('fetch', fetch);

    renderDashboard();
    const panel = screen.getByRole('region', { name: 'Follow-ups' });
    await user.click(within(panel).getByRole('checkbox', { name: 'Done: Send the revised quote' }));

    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      "The change didn't save. The database is locked.",
    );
    expect(within(panel).getByText('Send the revised quote')).toBeInTheDocument();
  });

  it('shows the message in place of the page when the dashboard cannot load', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ detail: "The figures can't be worked out." }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );

    renderWithData(<DashboardPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent("The figures can't be worked out.");
    expect(screen.queryByRole('region', { name: 'Open pipeline' })).toBeNull();
  });

  it('shows recent activity, stage changes with the arrow icon, and links each entry to its record', () => {
    renderDashboard();
    const panel = screen.getByRole('region', { name: 'Recent activity' });
    expect(within(panel).getByText('Moved from Proposal to Negotiation')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'Calder records upgrade' })).toHaveAttribute('href', '/deals/7');
    expect(within(panel).getByRole('link', { name: 'Priya Shah' })).toHaveAttribute('href', '/contacts/3');
    expect(panel.querySelector('.act-icon.is-stage')).not.toBeNull();
    expect(panel.querySelectorAll('.act-icon:not(.is-stage)')).toHaveLength(1);
  });
});
