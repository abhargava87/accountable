// The contacts table (spec 2.4): a status filter (All, Lead, Qualified, Customer, each with its count)
// that works together with the search.
import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useContacts, useDeleteContact } from '../../api/queries';
import type { Contact, ContactStatus } from '../../api/types';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { SearchBox } from '../../components/SearchBox';
import { Segmented } from '../../components/Segmented';
import { StatusPill } from '../../components/StatusPill';
import { errorText } from '../../lib/forms';
import { ContactForm } from './ContactForm';

type StatusFilter = 'all' | ContactStatus;

const EMPTY_MESSAGES: Record<StatusFilter, string> = {
  all: 'No contacts yet. Add one to start.',
  lead: 'No leads yet.',
  qualified: 'No qualified contacts yet.',
  customer: 'No customers yet.',
};

const columns: ColumnDef<Contact>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorFn: (row) => row.email ?? '', id: 'email', header: 'Email' },
  { accessorFn: (row) => row.organization?.name ?? '', id: 'organization', header: 'Organization' },
  { accessorFn: (row) => row.job_title ?? '', id: 'job_title', header: 'Job title' },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <StatusPill status={row.original.status} />,
  },
];

export function ContactsPage() {
  const navigate = useNavigate();
  const { data = [] } = useContacts();
  const remove = useDeleteContact();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  // The form is open while this holds a value: null means adding, a contact means editing it.
  const [form, setForm] = useState<{ contact: Contact | null } | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const counts = useMemo(
    () => ({
      all: data.length,
      lead: data.filter((c) => c.status === 'lead').length,
      qualified: data.filter((c) => c.status === 'qualified').length,
      customer: data.filter((c) => c.status === 'customer').length,
    }),
    [data],
  );
  const shown = useMemo(() => (filter === 'all' ? data : data.filter((c) => c.status === filter)), [data, filter]);

  function confirmDelete() {
    if (!deleting) return;
    remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) });
  }

  return (
    <>
      <PageHeader
        eyebrow="Leads become customers when they win a deal."
        title="Contacts"
        actions={
          <button type="button" className="btn" onClick={() => setForm({ contact: null })}>
            <Plus size={16} aria-hidden="true" /> Add contact
          </button>
        }
      />
      <section className="panel">
        <DataTable
          data={shown}
          columns={columns}
          rowId={(row) => String(row.id)}
          rowName={(row) => row.name}
          matches={(row, query) =>
            row.name.toLowerCase().includes(query) || (row.organization?.name ?? '').toLowerCase().includes(query)
          }
          search={search}
          emptyMessage={EMPTY_MESSAGES[filter]}
          noMatchMessage={(text) => `No contacts match "${text}".`}
          onRowClick={(row) => navigate(`/contacts/${row.id}`)}
          onEdit={(row) => setForm({ contact: row })}
          onDelete={(row) => {
            remove.reset();
            setDeleting(row);
          }}
          toolbar={
            <div className="toolbar">
              <Segmented
                label="Filter by status"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'All', count: counts.all },
                  { value: 'lead', label: 'Lead', count: counts.lead },
                  { value: 'qualified', label: 'Qualified', count: counts.qualified },
                  { value: 'customer', label: 'Customer', count: counts.customer },
                ]}
              />
              <SearchBox value={search} onChange={setSearch} placeholder="Search contacts" />
            </div>
          }
        />
      </section>
      {form ? <ContactForm contact={form.contact} onClose={() => setForm(null)} /> : null}
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          kind="contact"
          name={deleting.name}
          counts={{ deals: deleting.deal_count, activities: deleting.activity_count }}
          pending={remove.isPending}
          error={remove.isError ? errorText(remove.error) : undefined}
          onConfirm={confirmDelete}
        />
      ) : null}
    </>
  );
}
