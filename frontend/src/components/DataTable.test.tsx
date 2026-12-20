import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createColumnHelper } from '@tanstack/react-table';
import { useCallback } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from './DataTable';

interface Row {
  id: number;
  name: string;
  org: string | null;
  score: number;
}

const ROWS: Row[] = [
  { id: 1, name: 'Jane Smith', org: 'Acme Corp', score: 3 },
  { id: 2, name: 'Sam Lee', org: 'Northwind', score: 7 },
  { id: 3, name: 'Acme Pilot', org: null, score: 5 },
];

const helper = createColumnHelper<Row>();
const COLUMNS = [
  helper.accessor('name', { header: 'Name', cell: (info) => info.getValue() }),
  helper.accessor((row) => row.org ?? '', {
    id: 'org',
    header: 'Organization',
    cell: (info) => info.getValue() || 'None',
  }),
  helper.accessor('score', { header: 'Score', cell: (info) => info.getValue() }),
];

function Table({
  rows,
  search,
  onEdit,
  onRowClick,
}: {
  rows: Row[];
  search: string;
  onEdit?: (row: Row) => void;
  onRowClick?: (row: Row) => void;
}) {
  // Matches the rule for contacts and deals: the name, and the linked organization's name.
  const matches = useCallback(
    (row: Row, query: string) => `${row.name} ${row.org ?? ''}`.toLowerCase().includes(query),
    [],
  );
  return (
    <DataTable
      data={rows}
      columns={COLUMNS}
      rowId={(row) => String(row.id)}
      rowName={(row) => row.name}
      matches={matches}
      search={search}
      emptyMessage="No contacts yet. Add one to start."
      noMatchMessage={(query) => `No contacts match "${query}".`}
      onEdit={onEdit}
      onRowClick={onRowClick}
    />
  );
}

function bodyNames(): string[] {
  const table = screen.getByRole('table');
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelector('td')?.textContent ?? '');
}

describe('DataTable', () => {
  it('searches the name and the linked name, ignoring case', async () => {
    const { rerender } = render(<Table rows={ROWS} search="" />);
    expect(bodyNames()).toEqual(['Jane Smith', 'Sam Lee', 'Acme Pilot']);

    rerender(<Table rows={ROWS} search="ACME" />);
    expect(bodyNames()).toEqual(['Jane Smith', 'Acme Pilot']);

    rerender(<Table rows={ROWS} search="north" />);
    expect(bodyNames()).toEqual(['Sam Lee']);
  });

  it('sorts ascending, then descending, when a heading is clicked again', async () => {
    const user = userEvent.setup();
    render(<Table rows={ROWS} search="" />);
    const heading = screen.getByRole('button', { name: 'Name' });

    await user.click(heading);
    expect(bodyNames()).toEqual(['Acme Pilot', 'Jane Smith', 'Sam Lee']);
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending');

    await user.click(heading);
    expect(bodyNames()).toEqual(['Sam Lee', 'Jane Smith', 'Acme Pilot']);
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'descending');
  });

  it('sorts a number column ascending first, as it does a name column', async () => {
    const user = userEvent.setup();
    render(<Table rows={ROWS} search="" />);
    const heading = screen.getByRole('button', { name: 'Score' });

    await user.click(heading);
    expect(bodyNames()).toEqual(['Jane Smith', 'Acme Pilot', 'Sam Lee']);
    expect(screen.getByRole('columnheader', { name: 'Score' })).toHaveAttribute('aria-sort', 'ascending');

    await user.click(heading);
    expect(bodyNames()).toEqual(['Sam Lee', 'Acme Pilot', 'Jane Smith']);
    expect(screen.getByRole('columnheader', { name: 'Score' })).toHaveAttribute('aria-sort', 'descending');
  });

  it('shows the empty message when there are no rows', () => {
    render(<Table rows={[]} search="" />);
    expect(screen.getByText('No contacts yet. Add one to start.')).toBeInTheDocument();
  });

  it('says what the search matched nothing for', async () => {
    const { rerender } = render(<Table rows={ROWS} search="" />);
    rerender(<Table rows={ROWS} search="zzz" />);
    expect(screen.getByText('No contacts match "zzz".')).toBeInTheDocument();
  });

  it('opens the row on a click, but the edit button only edits', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onRowClick = vi.fn();
    render(<Table rows={ROWS} search="" onEdit={onEdit} onRowClick={onRowClick} />);

    await user.click(screen.getByRole('cell', { name: 'Sam Lee' }));
    expect(onRowClick).toHaveBeenLastCalledWith(ROWS[1]);

    await user.click(screen.getByRole('button', { name: 'Edit Sam Lee' }));
    expect(onEdit).toHaveBeenCalledWith(ROWS[1]);
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });
});
