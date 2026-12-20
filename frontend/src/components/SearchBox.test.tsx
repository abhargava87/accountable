import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SearchBox } from './SearchBox';

// The table keeps the search text, as the pages do, so typing shows up in the box.
function SearchableList({ onChange = vi.fn() }: { onChange?: (value: string) => void }) {
  const [search, setSearch] = useState('');
  return (
    <SearchBox
      value={search}
      onChange={(value) => {
        setSearch(value);
        onChange(value);
      }}
      placeholder="Search deals"
    />
  );
}

describe('SearchBox', () => {
  it('is a search field named Search, with its placeholder', () => {
    render(<SearchableList />);
    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveAttribute('placeholder', 'Search deals');
  });

  it('shows what is typed, so the table can filter as the user types', async () => {
    const user = userEvent.setup();
    render(<SearchableList />);
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'acme');
    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveValue('acme');
  });

  it('reports an empty search when the box is cleared', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchableList onChange={onChange} />);
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'acme');
    await user.clear(screen.getByRole('searchbox', { name: 'Search' }));
    expect(onChange).toHaveBeenLastCalledWith('');
  });
});
