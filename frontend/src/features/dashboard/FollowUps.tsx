// The follow-ups list behind the tile (spec 2.4). Oldest first. Ticking a box marks it done, and the refresh takes it off.
import type { FollowUp } from '../../api/types';
import { useUpdateActivity } from '../../api/queries';
import { Checkbox } from '../../components/Checkbox';
import { Pill } from '../../components/Pill';
import { errorText } from '../../lib/forms';
import { formatShortDate } from '../../lib/format';
import { PanelHead, RecordLink } from './shared';

export function FollowUpsPanel({ items }: { items: FollowUp[] }) {
  return (
    <section className="panel" aria-label="Follow-ups">
      <PanelHead title="Follow-ups" meta="Next 7 days" />
      {items.length === 0 ? (
        <p className="empty-timeline">Nothing due in the next 7 days.</p>
      ) : (
        <ul className="fu-list">
          {items.map((item) => (
            <FollowUpRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

function FollowUpRow({ item }: { item: FollowUp }) {
  const update = useUpdateActivity(item.id);
  return (
    <li className="fu">
      <Checkbox
        label={`Done: ${item.description}`}
        checked={update.isPending}
        onCheckedChange={(done) => done && update.mutate({ done: true })}
      />
      <div className="fu-body">
        <div className="fu-title">{item.description}</div>
        <div className="fu-record">
          <RecordLink recordType={item.record_type} recordId={item.record_id} name={item.record_name} />
          {item.overdue ? <> · {formatShortDate(item.follow_up_date)}</> : null}
        </div>
        {/* A tick that didn't save says so here, and the item stays in the list (spec 2.7). */}
        {update.isError ? (
          <p className="field-error" role="alert">{`The change didn't save. ${errorText(update.error)}`}</p>
        ) : null}
      </div>
      {item.overdue ? <Pill tone="late">Overdue</Pill> : <Pill tone="due">{formatShortDate(item.follow_up_date)}</Pill>}
    </li>
  );
}
