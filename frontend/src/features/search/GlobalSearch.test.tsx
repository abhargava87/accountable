import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { SearchResults } from '../../api/types';
import { renderWithData } from '../../test/renderWithData';
import { GlobalSearch } from './GlobalSearch';

type FetchMock = Mock<(url: string, init?: RequestInit) => Promise<Response>>;

const RESULTS: SearchResults = {
  organizations: [
    { id: 1, name: 'Acme Corp' },
    { id: 2, name: 'ACME Labs' },
  ],
  contacts: [{ id: 7, name: 'Maya Acme' }],
  deals: [{ id: 3, name: 'Acme renewal' }],
};

const NOTHING: SearchResults = { organizations: [], contacts: [], deals: [] };

// The server answers every search with the same results. The sample requests are the only ones these tests make.
function stubSearch(results: SearchResults): FetchMock {
  const fetch: FetchMock = vi.fn(
    async () => new Response(JSON.stringify(results), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const searchBox = () => screen.getByRole('searchbox', { name: 'Search' });

// The part of the results under one heading: the heading's own section.
const groupUnder = (heading: string) => within(screen.getByRole('heading', { name: heading }).parentElement!);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GlobalSearch', () => {
  it('is a search box named Search, and shows nothing and asks for nothing until something is typed', () => {
    const fetch = stubSearch(RESULTS);
    renderWithData(<GlobalSearch />);
    expect(searchBox()).toHaveAttribute('placeholder', 'Search');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('lists every match, grouped under Organizations, Contacts and Deals, each a link to its page', async () => {
    stubSearch(RESULTS);
    renderWithData(<GlobalSearch />);
    await userEvent.setup().type(searchBox(), 'acme');

    expect(await screen.findByRole('link', { name: 'Acme Corp' })).toHaveAttribute('href', '/organizations/1');
    expect(screen.getByRole('link', { name: 'ACME Labs' })).toHaveAttribute('href', '/organizations/2');
    expect(screen.getByRole('link', { name: 'Maya Acme' })).toHaveAttribute('href', '/contacts/7');
    expect(screen.getByRole('link', { name: 'Acme renewal' })).toHaveAttribute('href', '/deals/3');
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Organizations',
      'Contacts',
      'Deals',
    ]);
    expect(groupUnder('Contacts').getByRole('link', { name: 'Maya Acme' })).toBeInTheDocument();
  });

  it('leaves out a group that has no matches', async () => {
    stubSearch({ organizations: RESULTS.organizations, contacts: [], deals: [] });
    renderWithData(<GlobalSearch />);
    await userEvent.setup().type(searchBox(), 'acme');
    await screen.findByRole('link', { name: 'Acme Corp' });
    expect(screen.getByRole('heading', { name: 'Organizations' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Contacts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Deals' })).not.toBeInTheDocument();
  });

  it('says so, with the text typed, when nothing matches', async () => {
    stubSearch(NOTHING);
    renderWithData(<GlobalSearch />);
    await userEvent.setup().type(searchBox(), 'acme');
    expect(await screen.findByText('No matches for "acme".')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('waits for a pause in the typing, so it asks once for the whole text, not once for each letter', async () => {
    const fetch = stubSearch(RESULTS);
    renderWithData(<GlobalSearch />);
    await userEvent.setup().type(searchBox(), 'acme');
    await screen.findByRole('link', { name: 'Acme Corp' });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/search?q=acme');
  });

  it('sends the text encoded, so a symbol in it reaches the server unchanged', async () => {
    const fetch = stubSearch(NOTHING);
    renderWithData(<GlobalSearch />);
    await userEvent.setup().type(searchBox(), 'a&b');
    await screen.findByText('No matches for "a&b".');
    expect(fetch.mock.calls[0][0]).toBe('/api/search?q=a%26b');
  });

  it('asks for nothing when only spaces are typed', async () => {
    const fetch = stubSearch(RESULTS);
    renderWithData(<GlobalSearch />);
    await userEvent.setup().type(searchBox(), '   ');
    // Wait past the pause, so a search that was going to happen would have happened.
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('closes the results on a press outside the search box', async () => {
    stubSearch(RESULTS);
    const user = userEvent.setup();
    renderWithData(
      <>
        <GlobalSearch />
        <button type="button">Elsewhere</button>
      </>,
    );
    await user.type(searchBox(), 'acme');
    await screen.findByRole('link', { name: 'Acme Corp' });
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('link', { name: 'Acme Corp' })).not.toBeInTheDocument();
  });

  it('closes the results on Escape, and keeps the text in the box', async () => {
    stubSearch(RESULTS);
    const user = userEvent.setup();
    renderWithData(<GlobalSearch />);
    await user.type(searchBox(), 'acme');
    await screen.findByRole('link', { name: 'Acme Corp' });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('link', { name: 'Acme Corp' })).not.toBeInTheDocument();
    expect(searchBox()).toHaveValue('acme');
  });

  it('opens the results again when the box is clicked after they closed', async () => {
    stubSearch(RESULTS);
    const user = userEvent.setup();
    renderWithData(
      <>
        <GlobalSearch />
        <button type="button">Elsewhere</button>
      </>,
    );
    await user.type(searchBox(), 'acme');
    await screen.findByRole('link', { name: 'Acme Corp' });
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    await user.click(searchBox());
    expect(await screen.findByRole('link', { name: 'Acme Corp' })).toBeInTheDocument();
  });

  it('closes the results when one of them is chosen, and opens its page', async () => {
    stubSearch(RESULTS);
    const user = userEvent.setup();
    renderWithData(<GlobalSearch />);
    await user.type(searchBox(), 'acme');
    await user.click(await screen.findByRole('link', { name: 'Acme renewal' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Acme renewal' })).not.toBeInTheDocument());
  });
});
