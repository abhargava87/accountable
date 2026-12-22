// The deals table (spec 2.4). A late deal shows a Late pill beside its close date. Default sort: close date,
// earliest first. A deal with no organization or main contact shows that as an empty link (decision 1).
import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useDeals, useDeleteDeal, useTeamTime } from '../../api/queries';
import type { Deal } from '../../api/types';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable } from '../../components/DataTable';
import { MissingLink } from '../../components/MissingLink';
import { PageHeader } from '../../components/PageHeader';
import { Pill } from '../../components/Pill';
import { SearchBox } from '../../components/SearchBox';
import { StagePill } from '../../components/StagePill';
import { isLate } from '../../lib/deals';
import { errorText } from '../../lib/forms';
import { formatDate, money, percent } from '../../lib/format';
import { DealForm } from './DealForm';

const STAGE_ORDER = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

export function DealsPage() {
  const navigate = useNavigate();
  const { data = [] } = useDeals();
  const remove = useDeleteDeal();
  const [search, setSearch] = useState('');
  // The form is open while this holds a value: null means adding, a deal means editing it.
  const [form, setForm] = useState<{ deal: Deal | null } | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const { today } = useTeamTime();

  const columns: ColumnDef<Deal>[] = [
    { accessorKey: 'name', header: 'Name' },
    {
      accessorFn: (row) => row.organization?.name ?? '',
      id: 'organization',
      header: 'Organization',
      cell: ({ row }) =>
        row.original.organization ? row.original.organization.name : <MissingLink text="No organization" />,
    },
    {
      accessorFn: (row) => row.main_contact?.name ?? '',
      id: 'main_contact',
      header: 'Main contact',
      cell: ({ row }) =>
        row.original.main_contact ? row.original.main_contact.name : <MissingLink text="No contact" />,
    },
    {
      accessorFn: (row) => STAGE_ORDER.indexOf(row.stage),
      id: 'stage',
      header: 'Stage',
      cell: ({ row }) => <StagePill stage={row.original.stage} />,
    },
    {
      accessorKey: 'value',
      header: 'Value',
      cell: ({ getValue }) => <span className="num">{money(getValue<number>())}</span>,
    },
    {
      accessorKey: 'probability',
      header: 'Probability',
      cell: ({ getValue }) => <span className="num">{percent(getValue<number>())}</span>,
    },
    {
      accessorKey: 'close_date',
      header: 'Close date',
      cell: ({ row }) => (
        <>
          <span className="num">{formatDate(row.original.close_date)}</span>
          {isLate(row.original, today) ? (
            <Pill tone="late" className="late-tag">
              Late
            </Pill>
          ) : null}
        </>
      ),
    },
  ];

  function confirmDelete() {
    if (!deleting) return;
    remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) });
  }

  return (
    <>
      <PageHeader
        eyebrow="Every deal, with its stage, value and close date."
        title="Deals"
        actions={
          <button type="button" className="btn" onClick={() => setForm({ deal: null })}>
            <Plus size={16} aria-hidden="true" /> Add deal
          </button>
        }
      />
      <section className="panel">
        <DataTable
          data={data}
          columns={columns}
          rowId={(row) => String(row.id)}
          rowName={(row) => row.name}
          matches={(row, query) =>
            row.name.toLowerCase().includes(query) ||
            (row.organization?.name ?? '').toLowerCase().includes(query) ||
            (row.main_contact?.name ?? '').toLowerCase().includes(query)
          }
          search={search}
          emptyMessage="No deals yet. Add one to start."
          noMatchMessage={(text) => `No deals match "${text}".`}
          initialSorting={[{ id: 'close_date', desc: false }]}
          onRowClick={(row) => navigate(`/deals/${row.id}`)}
          onEdit={(row) => setForm({ deal: row })}
          onDelete={(row) => {
            remove.reset();
            setDeleting(row);
          }}
          toolbar={
            <div className="toolbar">
              <SearchBox value={search} onChange={setSearch} placeholder="Search deals" />
            </div>
          }
        />
      </section>
      {form ? <DealForm deal={form.deal} onClose={() => setForm(null)} today={today} /> : null}
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          kind="deal"
          name={deleting.name}
          counts={{ activities: deleting.activity_count }}
          pending={remove.isPending}
          error={remove.isError ? errorText(remove.error) : undefined}
          onConfirm={confirmDelete}
        />
      ) : null}
    </>
  );
}
