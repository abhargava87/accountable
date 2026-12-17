import { addDaysIso } from '../../lib/format';

// The follow-up pill on a timeline entry (spec 2.4): Marigold within 7 days, Raspberry when overdue,
// muted "Done" once done. Later follow-ups get a neutral pill with their date.
export type FollowUpState =
  | { kind: 'none' }
  | { kind: 'done'; date: string }
  | { kind: 'overdue'; date: string }
  | { kind: 'soon'; date: string }
  | { kind: 'later'; date: string };

export function followUpState(entry: { follow_up_date: string | null; done: boolean }, today: string): FollowUpState {
  if (!entry.follow_up_date) return { kind: 'none' };
  const date = entry.follow_up_date;
  if (entry.done) return { kind: 'done', date };
  if (date < today) return { kind: 'overdue', date };
  if (date <= addDaysIso(today, 7)) return { kind: 'soon', date };
  return { kind: 'later', date };
}
