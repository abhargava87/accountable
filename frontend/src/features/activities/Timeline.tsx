// A record's timeline, newest first (spec 2.4). Stage change entries are read only.
import { ArrowRight, Mail, NotebookPen, Pencil, Phone, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { useTeamTime, useUpdateActivity } from '../../api/queries';
import type { ActivityKind, TimelineEntry } from '../../api/types';
import { Checkbox } from '../../components/Checkbox';
import { Pill } from '../../components/Pill';
import { errorText } from '../../lib/forms';
import { formatDate, formatDateTime } from '../../lib/format';
import { followUpState, type FollowUpState } from './followUps';

const ICONS: Record<ActivityKind, typeof NotebookPen> = {
  note: NotebookPen,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
};

function FollowUpPill({ state }: { state: FollowUpState }) {
  switch (state.kind) {
    case 'none':
      return null;
    case 'done':
      return <Pill tone="done">Done</Pill>;
    case 'overdue':
      return <Pill tone="late">Overdue</Pill>;
    case 'soon':
      return <Pill tone="due">Follow-up {formatDate(state.date)}</Pill>;
    case 'later':
      return <Pill tone="neutral">Follow-up {formatDate(state.date)}</Pill>;
  }
}

interface TimelineProps {
  entries: TimelineEntry[];
  showDealNames?: boolean;
  emptyMessage: string;
  onEdit: (entry: TimelineEntry) => void;
  onDelete: (entry: TimelineEntry) => void;
}

export function Timeline({ entries, showDealNames = false, emptyMessage, onEdit, onDelete }: TimelineProps) {
  // Follow-ups are judged against the team's today (spec 2.4).
  const { today } = useTeamTime();
  if (entries.length === 0) return <p className="empty-timeline">{emptyMessage}</p>;
  return (
    <ol className="timeline">
      {entries.map((entry) => (
        <TimelineRow
          key={entry.id}
          entry={entry}
          showDealName={showDealNames}
          today={today}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </ol>
  );
}

function TimelineRow({
  entry,
  showDealName,
  today,
  onEdit,
  onDelete,
}: {
  entry: TimelineEntry;
  showDealName: boolean;
  today: string;
  onEdit: (entry: TimelineEntry) => void;
  onDelete: (entry: TimelineEntry) => void;
}) {
  const update = useUpdateActivity(entry.id);
  const isStageChange = entry.kind === 'stage_change';
  const Icon = ICONS[entry.kind];
  const state = followUpState(entry, today);

  return (
    <li className="timeline-entry">
      <span className={isStageChange ? 'timeline-icon is-stage' : 'timeline-icon'} aria-hidden="true">
        <Icon size={16} />
      </span>
      <div>
        <div className="timeline-text">{entry.description}</div>
        <div className="timeline-meta">
          {formatDateTime(entry.occurred_at)}
          {showDealName && entry.deal_name && entry.deal_id ? (
            <>
              {' · '}
              <Link className="record-link" to={`/deals/${entry.deal_id}`}>
                {entry.deal_name}
              </Link>
            </>
          ) : null}
          {entry.added_by ? (
            <>
              {' · '}
              <span>Added by {entry.added_by}</span>
            </>
          ) : null}
        </div>
        {/* A Done tick that didn't save says so here (spec 2.7). */}
        {update.isError ? (
          <p className="field-error" role="alert">{`The change didn't save. ${errorText(update.error)}`}</p>
        ) : null}
      </div>
      <div className="timeline-side">
        <FollowUpPill state={state} />
        {isStageChange ? null : (
          <div className="timeline-actions">
            <Checkbox label="Done" checked={entry.done} onCheckedChange={(done) => update.mutate({ done })} />
            <button type="button" className="icon-button" aria-label="Edit activity" onClick={() => onEdit(entry)}>
              <Pencil size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button icon-button-danger"
              aria-label="Delete activity"
              onClick={() => onDelete(entry)}
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
