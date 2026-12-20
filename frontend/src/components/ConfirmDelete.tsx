// Every delete asks first, and says what happens to the linked records (spec 2.3).
import { Dialog } from './Dialog';
import { plural } from '../lib/format';

export type DeletableKind = 'organization' | 'contact' | 'deal' | 'activity';

// The records a delete affects. Each count comes from the row being deleted (spec 2.3).
export interface DeleteCounts {
  contacts?: number;
  deals?: number;
  activities?: number;
}

const CANT_UNDO = "This can't be undone.";

// Sentence for the linked records. Agreement follows the number of records that stay.
function linkedSentence(kind: DeletableKind, counts: DeleteCounts): string {
  switch (kind) {
    case 'organization':
      return organizationSentence(counts);
    case 'contact':
      return contactSentence(counts);
    case 'deal':
      return dealSentence(counts);
    case 'activity':
      return '';
  }
}

function organizationSentence(counts: DeleteCounts): string {
  const contacts = counts.contacts ?? 0;
  const deals = counts.deals ?? 0;
  const parts = [contacts > 0 ? plural(contacts, 'contact') : null, deals > 0 ? plural(deals, 'deal') : null].filter(
    Boolean,
  );
  if (parts.length === 0) return '';
  return contacts + deals === 1
    ? `Its ${parts.join(' and ')} stays, but it loses its organization.`
    : `Its ${parts.join(' and ')} stay, but they lose their organization.`;
}

function contactSentence(counts: DeleteCounts): string {
  const deals = counts.deals ?? 0;
  const activities = counts.activities ?? 0;
  const sentences: string[] = [];
  if (deals > 0) sentences.push(dealsLoseMainContact(deals));
  if (activities > 0) sentences.push(activitiesDeleted(activities));
  return sentences.join(' ');
}

function dealsLoseMainContact(deals: number): string {
  return deals === 1
    ? `The ${plural(deals, 'deal')} stays, but it loses its main contact.`
    : `The ${plural(deals, 'deal')} stay, but they lose their main contact.`;
}

function activitiesDeleted(activities: number): string {
  return `The ${plural(activities, 'activity', 'activities')} on this contact ${activities === 1 ? 'is' : 'are'} deleted too.`;
}

function dealSentence(counts: DeleteCounts): string {
  const entries = counts.activities ?? 0;
  if (entries === 0) return '';
  return `The ${plural(entries, 'timeline entry', 'timeline entries')} on this deal ${entries === 1 ? 'is' : 'are'} deleted too.`;
}

export function deleteTitle(kind: DeletableKind, name: string): string {
  return kind === 'activity' ? 'Delete this activity?' : `Delete ${name}?`;
}

export function deleteDescription(kind: DeletableKind, counts: DeleteCounts): string {
  return [linkedSentence(kind, counts), CANT_UNDO].filter(Boolean).join(' ');
}

interface ConfirmDeleteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: DeletableKind;
  name: string;
  counts: DeleteCounts;
  pending: boolean;
  error?: string;
  onConfirm: () => void;
}

export function ConfirmDelete({
  open,
  onOpenChange,
  kind,
  name,
  counts,
  pending,
  error,
  onConfirm,
}: ConfirmDeleteProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={deleteTitle(kind, name)}
      description={deleteDescription(kind, counts)}
      footer={
        <>
          <button type="button" className="btn-text" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={onConfirm} disabled={pending}>
            Delete
          </button>
        </>
      }
    >
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
