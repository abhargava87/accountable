// The shared table for organizations, contacts and deals (spec 2.4): search, sort by heading, row actions,
// and empty states. All rows load at once; there is no pagination.
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import { useMemo, useState, type MouseEvent, type ReactNode } from 'react';

export interface DataTableProps<T> {
  data: T[];
  // Column value types differ per column, so the value type is left open.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<T, any>[];
  rowId: (row: T) => string;
  rowName: (row: T) => string;
  // Whether a row matches the search. The caller decides which names count (its own and its links).
  matches: (row: T, query: string) => boolean;
  search: string;
  emptyMessage: string;
  noMatchMessage: (search: string) => string;
  onRowClick?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  // Sorting starts here, e.g. the close date, earliest first on the deals table.
  initialSorting?: SortingState;
  toolbar?: ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  rowId,
  rowName,
  matches,
  search,
  emptyMessage,
  noMatchMessage,
  onRowClick,
  onEdit,
  onDelete,
  initialSorting = [],
  toolbar,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const query = search.trim().toLowerCase();
  const visible = useMemo(() => (query ? data.filter((row) => matches(row, query)) : data), [data, matches, query]);
  const hasActions = Boolean(onEdit || onDelete);

  const table = useReactTable({
    data: visible,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableSortingRemoval: false, // a heading goes ascending, then descending, then ascending again
    // Spec 2.4: the first click sorts ascending for every heading. Without this, TanStack sorts number columns descending first.
    sortDescFirst: false,
    getRowId: (row) => rowId(row),
  });

  const colSpan = columns.length + (hasActions ? 1 : 0);

  function handleRowClick(event: MouseEvent<HTMLTableRowElement>, row: T) {
    // Buttons inside the row keep their own clicks (edit and delete).
    if ((event.target as HTMLElement).closest('button')) return;
    onRowClick?.(row);
  }

  return (
    <>
      {toolbar}
      <table className="data-table">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const direction = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    aria-sort={direction ? (direction === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {header.isPlaceholder ? null : (
                      <button type="button" className="sort-button" onClick={header.column.getToggleSortingHandler()}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {direction === 'asc' ? <ArrowUp size={14} aria-hidden="true" /> : null}
                        {direction === 'desc' ? <ArrowDown size={14} aria-hidden="true" /> : null}
                      </button>
                    )}
                  </th>
                );
              })}
              {hasActions ? <th aria-label="Actions" /> : null}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              className={onRowClick ? 'is-clickable' : undefined}
              onClick={(event) => handleRowClick(event, row.original)}
            >
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
              ))}
              {hasActions ? (
                <td className="row-actions">
                  {onEdit ? (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Edit ${rowName(row.original)}`}
                      onClick={() => onEdit(row.original)}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                  ) : null}
                  {onDelete ? (
                    <button
                      type="button"
                      className="icon-button icon-button-danger"
                      aria-label={`Delete ${rowName(row.original)}`}
                      onClick={() => onDelete(row.original)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  ) : null}
                </td>
              ) : null}
            </tr>
          ))}
          {visible.length === 0 ? (
            <tr>
              <td colSpan={colSpan} className="empty-row">
                {data.length === 0 || !query ? emptyMessage : noMatchMessage(search.trim())}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </>
  );
}
