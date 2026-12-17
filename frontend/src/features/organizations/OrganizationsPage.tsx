// The organizations table (spec 2.4): name, industry, website, contact and deal counts.
import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useDeleteOrganization, useOrganizations } from '../../api/queries';
import type { Organization } from '../../api/types';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { SearchBox } from '../../components/SearchBox';
import { errorText } from '../../lib/forms';
import { OrganizationForm } from './OrganizationForm';
import { WebsiteLink } from './WebsiteLink';

const columns: ColumnDef<Organization>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorFn: (row) => row.industry ?? '', id: 'industry', header: 'Industry' },
  {
    accessorFn: (row) => row.website ?? '',
    id: 'website',
    header: 'Website',
    cell: ({ row }) => (row.original.website ? <WebsiteLink website={row.original.website} /> : null),
  },
  {
    accessorKey: 'contact_count',
    header: 'Contacts',
    cell: ({ getValue }) => <span className="num">{getValue<number>()}</span>,
  },
  {
    accessorKey: 'deal_count',
    header: 'Deals',
    cell: ({ getValue }) => <span className="num">{getValue<number>()}</span>,
  },
];

export function OrganizationsPage() {
  const navigate = useNavigate();
  const { data = [] } = useOrganizations();
  const remove = useDeleteOrganization();
  const [search, setSearch] = useState('');
  // The form is open while this holds a value: null means adding, an organization means editing it.
  const [form, setForm] = useState<{ organization: Organization | null } | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  function confirmDelete() {
    if (!deleting) return;
    remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) });
  }

  return (
    <>
      <PageHeader
        eyebrow="The companies you sell to, with their people and deals."
        title="Organizations"
        actions={
          <button type="button" className="btn" onClick={() => setForm({ organization: null })}>
            <Plus size={16} aria-hidden="true" /> Add organization
          </button>
        }
      />
      <section className="panel">
        <DataTable
          data={data}
          columns={columns}
          rowId={(row) => String(row.id)}
          rowName={(row) => row.name}
          matches={(row, query) => row.name.toLowerCase().includes(query)}
          search={search}
          emptyMessage="No organizations yet. Add one to start."
          noMatchMessage={(text) => `No organizations match "${text}".`}
          onRowClick={(row) => navigate(`/organizations/${row.id}`)}
          onEdit={(row) => setForm({ organization: row })}
          onDelete={(row) => {
            remove.reset();
            setDeleting(row);
          }}
          toolbar={
            <div className="toolbar">
              <SearchBox value={search} onChange={setSearch} placeholder="Search organizations" />
            </div>
          }
        />
      </section>
      {form ? <OrganizationForm organization={form.organization} onClose={() => setForm(null)} /> : null}
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          kind="organization"
          name={deleting.name}
          counts={{ contacts: deleting.contact_count, deals: deleting.deal_count }}
          pending={remove.isPending}
          error={remove.isError ? errorText(remove.error) : undefined}
          onConfirm={confirmDelete}
        />
      ) : null}
    </>
  );
}
