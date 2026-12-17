import type { ContactStatus } from '../api/types';
import { Pill } from './Pill';

const LABELS: Record<ContactStatus, string> = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' };

export function StatusPill({ status }: { status: ContactStatus }) {
  return <Pill tone={status}>{LABELS[status]}</Pill>;
}
