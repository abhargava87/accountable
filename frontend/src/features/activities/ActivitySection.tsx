// The timeline panel on a contact or deal page: the Log activity button, the entries, and the dialogs
// for logging, editing and deleting an activity (spec 2.4).
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useDeleteActivity } from '../../api/queries';
import type { TimelineEntry } from '../../api/types';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { errorText } from '../../lib/forms';
import { ActivityDialog } from './ActivityDialog';
import { Timeline } from './Timeline';

interface ActivitySectionProps {
  parent: { contactId: number } | { dealId: number };
  entries: TimelineEntry[];
  showDealNames?: boolean;
}

export function ActivitySection({ parent, entries, showDealNames = false }: ActivitySectionProps) {
  const remove = useDeleteActivity();
  // The dialog is open while this holds a value: null for logging, an entry for editing it.
  const [dialog, setDialog] = useState<{ activity: TimelineEntry | null } | null>(null);
  const [deleting, setDeleting] = useState<TimelineEntry | null>(null);

  function confirmDelete() {
    if (!deleting) return;
    remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) });
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Timeline</h2>
        <button type="button" className="btn" onClick={() => setDialog({ activity: null })}>
          <Plus size={16} aria-hidden="true" /> Log activity
        </button>
      </div>
      <Timeline
        entries={entries}
        showDealNames={showDealNames}
        emptyMessage="No activity yet. Log a note, call or email to start."
        onEdit={(entry) => setDialog({ activity: entry })}
        onDelete={(entry) => {
          remove.reset();
          setDeleting(entry);
        }}
      />
      {dialog ? <ActivityDialog parent={parent} activity={dialog.activity} onClose={() => setDialog(null)} /> : null}
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          kind="activity"
          name=""
          counts={{}}
          pending={remove.isPending}
          error={remove.isError ? errorText(remove.error) : undefined}
          onConfirm={confirmDelete}
        />
      ) : null}
    </section>
  );
}
